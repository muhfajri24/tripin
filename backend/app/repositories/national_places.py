"""User-triggered, bounded OpenStreetMap catalog for Indonesian trip planning.

OSM supplies identity and approximate coordinates. Opening hours, admission and
hotel rates remain unknown unless the user supplies cost estimates.
"""

import json
import hashlib
import re
import time
from pathlib import Path
from threading import Lock
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.models import Coordinates, Place
from app.domain.planner import scope

USER_AGENT = "TripinTravelPlanner/1.0 (https://github.com/muhfajri24/tripin)"
NOMINATIM = "https://nominatim.openstreetmap.org/search"
# Leave enough time for an API response before the 30-second browser lookup timeout.
GEOCODE_TIMEOUT = 5
OVERPASS_TIMEOUT = 5
OVERPASS_BUDGET = 13
OVERPASS = (
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter",
)
DESTINATION = re.compile(r"^osm-(-?\d+)_(-?\d+)$")
OSM_PLACE = re.compile(r"^osm-(node|way|relation)-(\d{1,15})$")


class NationalCatalogError(RuntimeError):
    pass


class DestinationNotFound(NationalCatalogError):
    pass


def snapshot_version(entry):
    """Stable content version for one area, independent of place ordering."""
    payload = {
        "destinationId": entry["destinationId"],
        "name": entry["name"],
        "center": entry["center"],
        "places": sorted(entry["places"], key=lambda place: place["id"]),
    }
    canonical = json.dumps(
        payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    )
    return "osm_snapshot_" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


def national_snapshot_version(entries):
    """Version of the reviewed multi-area snapshot stored in Supabase."""
    canonical = json.dumps(
        entries, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    )
    return "national_osm_" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


def _json_request(url, data=None, timeout=12):
    request = Request(
        url, data=data, headers={"User-Agent": USER_AGENT, "Accept": "application/json"}
    )
    try:
        with urlopen(request, timeout=timeout) as response:
            raw = response.read(2_000_001)
    except Exception as exc:
        raise NationalCatalogError(
            "Sumber OpenStreetMap sedang tidak tersedia. Coba lagi nanti."
        ) from exc
    if len(raw) > 2_000_000:
        raise NationalCatalogError("Respons katalog terlalu besar.")
    try:
        return json.loads(raw)
    except (ValueError, UnicodeDecodeError) as exc:
        raise NationalCatalogError("Respons katalog tidak valid.") from exc


def _destination_center(destination_id):
    match = DESTINATION.fullmatch(destination_id)
    if not match:
        raise NationalCatalogError("ID daerah tidak valid.")
    lat, lng = int(match[1]) / 100000, int(match[2]) / 100000
    if not (-11.5 <= lat <= 6.5 and 94 <= lng <= 142):
        raise NationalCatalogError("Daerah di luar Indonesia.")
    return lat, lng


def _unknown(source="provider"):
    return {
        "sourceType": source,
        "sourceRef": None,
        "checkedAt": None,
        "status": "unverified",
    }


def _estimated(ref):
    return {
        "sourceType": "provider",
        "sourceRef": ref,
        "checkedAt": None,
        "status": "estimated",
    }


_OSM_DAYS = {day: i for i, day in enumerate(("Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"))}
_HOURS_RULE = re.compile(
    r"(?:(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?\s+)?"
    r"(off|closed|(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d)",
    re.I,
)


def _opening_windows(raw):
    """Parse only complete, simple weekly OSM hours; unknown syntax stays unknown."""
    if not isinstance(raw, str) or not raw.strip():
        return None
    if raw.strip() == "24/7":
        return [
            {"weekday": day, "opens": "00:00", "closes": "23:59"} for day in range(7)
        ]
    windows = []
    for rule in raw.split(";"):
        rule = rule.strip()
        match = _HOURS_RULE.fullmatch(rule)
        if not match:
            return None
        first, last, hours = match.groups()
        if not first:
            return None
        start = _OSM_DAYS[first.title()]
        end = _OSM_DAYS[last.title()] if last else start
        days = []
        day = start
        while True:
            days.append(day)
            if day == end:
                break
            day = (day + 1) % 7
        if hours.lower() in {"off", "closed"}:
            windows = [window for window in windows if window["weekday"] not in days]
            continue
        opens, closes = hours.split("-")
        if opens >= closes:
            return None  # Overnight rules need a separate date-aware representation.
        windows.extend(
            {"weekday": weekday, "opens": opens, "closes": closes} for weekday in days
        )
    return windows or []


def _convert(element, destination_id):
    tags = element.get("tags") or {}
    name = tags.get("name")
    center = element.get("center") or element
    if (
        not isinstance(name, str)
        or not name.strip()
        or "lat" not in center
        or "lon" not in center
    ):
        return None
    tourism = tags.get("tourism", "")
    amenity = tags.get("amenity", "")
    natural = tags.get("natural", "")
    historic = tags.get("historic", "")
    leisure = tags.get("leisure", "")
    if tourism in {
        "hotel",
        "guest_house",
        "hostel",
        "motel",
        "chalet",
        "resort",
        "villa",
    }:
        categories = (
            ["lodging", "staycation"]
            if tourism in {"chalet", "resort", "villa"}
            else ["lodging"]
        )
        kind, duration, basis = "lodging", 1, "room_night"
    elif amenity in {"restaurant", "cafe", "fast_food"}:
        kind, categories, duration, basis = "food", ["food"], 60, "person"
    elif amenity in {"spa", "public_bath"} or leisure == "resort":
        kind, categories, duration, basis = "attraction", ["staycation"], 90, "person"
    elif (
        tourism
        in {
            "attraction",
            "museum",
            "viewpoint",
            "zoo",
            "theme_park",
            "gallery",
            "artwork",
            "picnic_site",
        }
        or natural in {"beach", "waterfall", "peak", "cave_entrance"}
        or historic
        in {
            "monument",
            "memorial",
            "castle",
            "ruins",
            "archaeological_site",
            "fort",
            "temple",
        }
        or leisure in {"park", "garden"}
    ):
        kind = "attraction"
        categories = (
            ["culture", "attraction"]
            if tourism in {"museum", "gallery", "artwork"} or historic
            else ["beach", "nature"]
            if natural == "beach"
            else ["nature", "attraction"]
            if tourism == "viewpoint" or natural or leisure
            else ["attraction"]
        )
        duration, basis = 90, "person"
    else:
        return None
    osm_type = element.get("type")
    osm_id = element.get("id")
    if osm_type not in {"node", "way", "relation"} or not isinstance(osm_id, int):
        return None
    ref = f"https://www.openstreetmap.org/{osm_type}/{osm_id}"
    address_parts = [
        tags.get(key)
        for key in (
            "addr:housenumber",
            "addr:street",
            "addr:village",
            "addr:subdistrict",
            "addr:district",
            "addr:city",
            "addr:postcode",
        )
        if isinstance(tags.get(key), str) and tags.get(key).strip()
    ]
    address = tags.get("addr:full") or ", ".join(dict.fromkeys(address_parts)) or None
    hours = _opening_windows(tags.get("opening_hours"))
    # OSM's explicit fee=no is evidence of free admission for attractions only.
    # A missing fee tag (or a generic fee=yes) never implies an exact price.
    free_admission = kind == "attraction" and tags.get("fee") == "no"
    try:
        return Place.model_validate(
            {
                "id": f"osm-{osm_type}-{osm_id}",
                "name": name.strip()[:1000],
                "destinationId": destination_id,
                "coordinates": {
                    "lat": float(center["lat"]),
                    "lng": float(center["lon"]),
                },
                "address": address[:1000] if address else None,
                "categories": categories,
                "kind": kind,
                "visitDurationMin": duration,
                "durationEvidence": _estimated(
                    "Planning estimate; not an OSM visit duration"
                ),
                "openingWindows": hours,
                "dateExceptions": [],
                "prices": [
                    {
                        "amountIdr": 0 if free_admission else None,
                        "basis": basis,
                        "evidence": _estimated(ref) if free_admission else _unknown(),
                    }
                ],
                "openingEvidence": _estimated(ref) if hours is not None else _unknown(),
                "locationEvidence": _estimated(ref),
                "identityEvidence": _estimated(ref),
                "isLocalBusiness": None,
                "localBusinessEvidence": _unknown(),
                "googlePlaceId": None,
            }
        )
    except (ValueError, TypeError):
        return None


class NationalPlaceRepository:
    """Wraps the canonical catalog; never substitutes OSM for a failed canonical source."""

    def __init__(self, base, use_seed=True, remote_seed=False):
        self.base = base
        self._remote_seed = remote_seed
        self.version = base.version
        self._yogyakarta_version = base.version
        self._cache = {}
        self._source_failures = {}
        self._lock = Lock()
        self._geocode_cache = {}
        self._last_geocode = 0.0
        self._live_calls = []
        self._seed_names = {}
        self._seed_ids = set()
        self._seed_places = {}
        self._seed_versions = {}
        self._extra_lodgings = {}
        self._lodging_search_cache = {}
        seed_path = (
            Path(__file__).resolve().parents[1] / "data" / "national-osm-snapshot.json"
        )
        if use_seed and seed_path.exists():
            snapshot = json.loads(seed_path.read_text(encoding="utf-8"))
            if remote_seed:
                expected_version = national_snapshot_version(snapshot["destinations"])
                if base.version != expected_version:
                    raise ValueError(
                        "Configured national dataset version differs from snapshot"
                    )
                from .places import LocalPlaceRepository

                self._yogyakarta_version = LocalPlaceRepository().version
            for entry in snapshot.get("destinations", []):
                destination_id = entry["destinationId"]
                places = [Place.model_validate(p) for p in entry["places"]]
                if not remote_seed:
                    self._cache[destination_id] = (float("inf"), places)
                self._seed_ids.add(destination_id)
                self._seed_places[destination_id] = places
                self._seed_versions[destination_id] = snapshot_version(entry)
                self._seed_names[entry["name"].casefold()] = {
                    "destinationId": destination_id,
                    "name": entry["name"],
                    "center": entry["center"],
                    "places": [p.model_copy(deep=True) for p in places],
                }

    def version_for(self, destination_id):
        return (
            self._yogyakarta_version
            if destination_id == "yogyakarta"
            else self._seed_versions[destination_id]
            if destination_id in self._seed_versions
            else "osm_user_query_v1"
        )

    def _check_live_budget(self):
        now = time.monotonic()
        self._live_calls = [stamp for stamp in self._live_calls if now - stamp < 3600]
        if len(self._live_calls) >= 80:
            raise NationalCatalogError(
                "Batas pencarian daerah sementara tercapai. Coba lagi nanti."
            )
        self._live_calls.append(now)

    def lookup(self, name):
        name = name.strip()
        if not 2 <= len(name) <= 100:
            raise NationalCatalogError("Isi nama kota atau daerah di Indonesia.")
        if name.casefold() in {"yogyakarta", "jogja", "yogya"}:
            return {
                "destinationId": "yogyakarta",
                "name": "Yogyakarta",
                "center": {"lat": -7.7956, "lng": 110.3695},
                "places": self.list_places("yogyakarta"),
            }
        key = name.casefold()
        if key in self._seed_names:
            entry = self._seed_names[key]
            return {**entry, "places": self.list_places(entry["destinationId"])}
        with self._lock:
            if key in self._geocode_cache:
                result = self._geocode_cache[key]
            else:
                remaining = 1.0 - (time.monotonic() - self._last_geocode)
                if remaining > 0:
                    time.sleep(remaining)
                self._last_geocode = time.monotonic()
                self._check_live_budget()
                query = urlencode(
                    {
                        "q": name,
                        "format": "jsonv2",
                        "addressdetails": 1,
                        "limit": 1,
                    }
                )
                data = _json_request(f"{NOMINATIM}?{query}", timeout=GEOCODE_TIMEOUT)
                result = data[0] if isinstance(data, list) and data else None
                self._geocode_cache[key] = result
        if (
            not result
            or result.get("address", {}).get("country_code") != "id"
            or result.get("category") not in {"place", "boundary"}
            or result.get("type")
            not in {
                "administrative",
                "city",
                "town",
                "village",
                "hamlet",
                "island",
                "archipelago",
                "county",
                "state",
                "suburb",
                "neighbourhood",
                "quarter",
                "municipality",
            }
        ):
            raise DestinationNotFound("Daerah tidak ditemukan di Indonesia.")
        lat, lng = float(result["lat"]), float(result["lon"])
        destination_id = f"osm-{round(lat * 100000)}_{round(lng * 100000)}"
        places = self.list_places(destination_id)
        return {
            "destinationId": destination_id,
            "name": result.get("name") or name,
            "center": {"lat": lat, "lng": lng},
            "places": places,
        }

    def list_places(self, destination_id, query="", kind=None):
        if destination_id == "yogyakarta":
            places = self.base.list_places(destination_id, query, kind)
            extras = self._extra_lodgings.get(destination_id, {}).values()
            return places + [
                p.model_copy(deep=True)
                for p in extras
                if (not kind or kind == "lodging")
                and query.casefold() in p.name.casefold()
            ]
        if self._remote_seed and destination_id in self._seed_ids:
            places = self.base.list_places(destination_id)
            expected = self._seed_places[destination_id]
            if {p.id: p.model_dump(mode="json") for p in places} != {
                p.id: p.model_dump(mode="json") for p in expected
            }:
                from .supabase_places import PlaceSourceError

                raise PlaceSourceError(
                    "Supabase national catalog differs from bundled snapshot"
                )
            words = query.casefold()
            return [
                p
                for p in places
                if (not kind or p.kind == kind)
                and words
                in (
                    p.name + " " + (p.address or "") + " " + " ".join(p.categories)
                ).casefold()
            ]
        lat, lng = _destination_center(destination_id)
        with self._lock:
            cached = self._cache.get(destination_id)
            if cached and cached[0] > time.monotonic():
                places = cached[1]
            else:
                if self._source_failures.get(destination_id, 0) > time.monotonic():
                    raise NationalCatalogError(
                        "Katalog daerah sedang tidak tersedia. Coba lagi sebentar."
                    )
                around = f"(around:20000,{lat:.5f},{lng:.5f})"
                osm_query = (
                    "[out:json][timeout:18];"
                    f'nwr{around}[name][tourism~"^(attraction|museum|viewpoint|zoo|theme_park|gallery|artwork|picnic_site)$"];out center 70;'
                    f'nwr{around}[name][natural~"^(beach|waterfall|peak|cave_entrance)$"];out center 40;'
                    f'nwr{around}[name][historic~"^(monument|memorial|castle|ruins|archaeological_site|fort|temple)$"];out center 40;'
                    f'nwr{around}[name][leisure~"^(park|garden)$"];out center 40;'
                    f'nwr{around}[name][amenity~"^(restaurant|cafe|fast_food)$"];out center 50;'
                    f'nwr{around}[name][tourism~"^(hotel|guest_house|hostel|motel|chalet|resort|villa)$"];out center 40;'
                    f'nwr{around}[name][amenity~"^(spa|public_bath)$"];out center 30;'
                    f"nwr{around}[name][leisure=resort];out center 20;"
                )
                last_error = None
                data = None
                deadline = time.monotonic() + OVERPASS_BUDGET
                for endpoint in OVERPASS:
                    remaining = deadline - time.monotonic()
                    if remaining < 1:
                        break
                    try:
                        self._check_live_budget()
                        data = _json_request(
                            endpoint,
                            urlencode({"data": osm_query}).encode(),
                            timeout=min(OVERPASS_TIMEOUT, remaining),
                        )
                        break
                    except NationalCatalogError as exc:
                        last_error = exc
                if data is None:
                    self._source_failures[destination_id] = time.monotonic() + 60
                    raise last_error or NationalCatalogError(
                        "Katalog daerah belum tersedia."
                    )
                if not isinstance(data, dict) or not isinstance(
                    data.get("elements"), list
                ):
                    raise NationalCatalogError("Katalog daerah tidak valid.")
                by_id = {}
                for element in data["elements"]:
                    place = _convert(element, destination_id)
                    if place and scope(place.coordinates, destination_id):
                        by_id[place.id] = place
                places = list(by_id.values())
                if not any(p.kind != "lodging" for p in places):
                    raise DestinationNotFound(
                        "Belum ada tempat wisata yang cukup untuk daerah ini."
                    )
                self._cache[destination_id] = (time.monotonic() + 3600, places)
        words = query.casefold()
        return [
            p.model_copy(deep=True)
            for p in [*places, *self._extra_lodgings.get(destination_id, {}).values()]
            if (not kind or p.kind == kind)
            and words
            in (
                p.name + " " + (p.address or "") + " " + " ".join(p.categories)
            ).casefold()
        ]

    def get_place(self, place_id):
        if not place_id.startswith("osm-"):
            return self.base.get_place(place_id)
        if self._remote_seed:
            place = self.base.get_place(place_id)
            if place and place.destinationId in self._seed_ids:
                return next(
                    (
                        p
                        for p in self.list_places(place.destinationId)
                        if p.id == place_id
                    ),
                    None,
                )
        for extras in self._extra_lodgings.values():
            if place_id in extras:
                return extras[place_id].model_copy(deep=True)
        for _, places in self._cache.values():
            for place in places:
                if place.id == place_id:
                    return place.model_copy(deep=True)
        return None

    def list_lodging(self, destination_id):
        return self.list_places(destination_id, kind="lodging")

    def ensure_lodging(self, destination_id, place_id):
        """Resolve a selected OSM hotel on a different worker or after restart."""
        cached = (
            self.base.list_lodging(destination_id)
            if destination_id == "yogyakarta"
            else self.list_places(destination_id, kind="lodging")
            if self._remote_seed and destination_id in self._seed_ids
            else self._cache.get(destination_id, (0, []))[1]
        )
        if any(
            p.id == place_id and p.kind == "lodging" for p in cached
        ) or place_id in self._extra_lodgings.get(destination_id, {}):
            return
        match = OSM_PLACE.fullmatch(place_id)
        if not match:
            return
        if destination_id != "yogyakarta":
            _destination_center(destination_id)
        osm_query = f"[out:json][timeout:18];{match[1]}({match[2]});out center;"
        with self._lock:
            last_error = None
            for endpoint in OVERPASS:
                try:
                    self._check_live_budget()
                    data = _json_request(
                        endpoint, urlencode({"data": osm_query}).encode(), timeout=23
                    )
                    break
                except NationalCatalogError as exc:
                    last_error = exc
            else:
                raise last_error
            if not isinstance(data, dict) or not isinstance(data.get("elements"), list):
                raise NationalCatalogError("Respons hotel tidak valid.")
            for element in data["elements"]:
                place = _convert(element, destination_id)
                if (
                    place
                    and place.id == place_id
                    and place.kind == "lodging"
                    and scope(place.coordinates, destination_id)
                ):
                    self._extra_lodgings.setdefault(destination_id, {})[place.id] = (
                        place
                    )
                    return

    def search_lodging(self, destination_id, query, area=""):
        """Search a named hotel in the planning area, then retain it for planning."""
        query = query.strip()
        if len(query) < 3 or len(query) > 80:
            raise NationalCatalogError("Ketik sedikitnya 3 huruf nama hotel.")
        if destination_id != "yogyakarta":
            _destination_center(destination_id)
        key = (destination_id, query.casefold(), area.casefold())
        cached = (
            self.base.list_places(destination_id, kind="lodging")
            if destination_id == "yogyakarta"
            else self.list_places(destination_id, kind="lodging")
            if self._remote_seed and destination_id in self._seed_ids
            else self._cache.get(destination_id, (0, []))[1]
        )
        known = [
            p.model_copy(deep=True)
            for p in [*cached, *self._extra_lodgings.get(destination_id, {}).values()]
            if p.kind == "lodging" and query.casefold() in p.name.casefold()
        ]
        with self._lock:
            if key in self._lodging_search_cache:
                return [
                    p.model_copy(deep=True) for p in self._lodging_search_cache[key]
                ]
            if destination_id == "yogyakarta":
                lat, lng = -7.7956, 110.3695
            else:
                lat, lng = _destination_center(destination_id)
            found = {p.id: p for p in known}
            # Nominatim can find a named hotel outside the 30 km city-center
            # radius (e.g. a hotel in Cilegon when the user enters Banten).
            # Only accept hotel entities whose address matches the chosen area.
            variants = list(
                dict.fromkeys(
                    [query, re.sub(r"^(?:the|hotel)\s+", "", query, flags=re.I)]
                )
            )
            wanted = {
                token.replace("royale", "royal")
                for token in re.findall(r"[a-z0-9]+", query.casefold())
                if token not in {"the", "hotel", "penginapan", "di"}
            }
            for variant in variants[:2]:
                if not wanted:
                    break
                try:
                    remaining = 1.0 - (time.monotonic() - self._last_geocode)
                    if remaining > 0:
                        time.sleep(remaining)
                    self._last_geocode = time.monotonic()
                    self._check_live_budget()
                    params = urlencode(
                        {
                            "q": variant,
                            "countrycodes": "id",
                            "format": "jsonv2",
                            "addressdetails": 1,
                            "limit": 5,
                        }
                    )
                    matches = _json_request(f"{NOMINATIM}?{params}")
                except NationalCatalogError:
                    continue
                for item in matches if isinstance(matches, list) else []:
                    if (
                        item.get("category") != "tourism"
                        or item.get("type")
                        not in {"hotel", "guest_house", "hostel", "motel"}
                        or item.get("address", {}).get("country_code") != "id"
                        or not isinstance(item.get("osm_id"), int)
                    ):
                        continue
                    actual = {
                        token.replace("royale", "royal")
                        for token in re.findall(
                            r"[a-z0-9]+", (item.get("name") or "").casefold()
                        )
                    }
                    if not wanted.issubset(actual):
                        continue
                    in_area = area and any(
                        area.casefold() in str(value).casefold()
                        for field, value in item["address"].items()
                        if field not in {"country", "country_code", "postcode"}
                    )
                    center = {"lat": float(item["lat"]), "lng": float(item["lon"])}
                    nearby = scope(Coordinates.model_validate(center), destination_id)
                    if not nearby and not in_area:
                        continue
                    target_id = (
                        destination_id
                        if nearby
                        else f"osm-{round(center['lat'] * 100000)}_{round(center['lng'] * 100000)}"
                    )
                    element = {
                        "type": item.get("osm_type"),
                        "id": item["osm_id"],
                        "lat": center["lat"],
                        "lon": center["lng"],
                        "tags": {
                            "name": item.get("name"),
                            "tourism": item["type"],
                            "addr:full": item.get("display_name"),
                        },
                    }
                    place = _convert(element, target_id)
                    if place:
                        found[place.id] = place
                        self._extra_lodgings.setdefault(target_id, {})[place.id] = place
                if found:
                    result = list(found.values())
                    self._lodging_search_cache[key] = result
                    return [p.model_copy(deep=True) for p in result]
            # Limit by name and distance on the provider side. Escape user input
            # before embedding it in the Overpass regular expression.
            pattern = json.dumps(
                re.escape(variants[-1]).replace(r"\ ", " "), ensure_ascii=False
            )
            osm_query = (
                "[out:json][timeout:18];"
                f"nwr(around:30000,{lat:.5f},{lng:.5f})[name~{pattern},i]"
                '[tourism~"^(hotel|guest_house|hostel|motel)$"];out center 100;'
            )
            last_error = None
            for endpoint in OVERPASS:
                try:
                    self._check_live_budget()
                    data = _json_request(
                        endpoint, urlencode({"data": osm_query}).encode(), timeout=23
                    )
                    break
                except NationalCatalogError as exc:
                    last_error = exc
            else:
                if known:
                    return known
                raise last_error
            if not isinstance(data, dict) or not isinstance(data.get("elements"), list):
                raise NationalCatalogError("Respons pencarian hotel tidak valid.")
            extras = self._extra_lodgings.setdefault(destination_id, {})
            for element in data["elements"]:
                place = _convert(element, destination_id)
                if (
                    place
                    and place.kind == "lodging"
                    and scope(place.coordinates, destination_id)
                    and query.casefold() in place.name.casefold()
                ):
                    found[place.id] = place
                    extras[place.id] = place
            result = list(found.values())
            self._lodging_search_cache[key] = result
            return [p.model_copy(deep=True) for p in result]

    def get_place_evidence(self, place_id):
        place = self.get_place(place_id)
        return (
            {}
            if place is None
            else {
                k: v
                for k, v in place.model_dump(mode="json").items()
                if k.endswith("Evidence")
            }
        )
