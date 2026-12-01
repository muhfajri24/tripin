"""Import and clean bounded OpenStreetMap responses for Indonesian cities.

Usage:
  python -m scripts.import_national_snapshot CITY LAT LNG RAW_JSON
  python -m scripts.import_national_snapshot --clean-existing
"""

import argparse
import json
import re
from datetime import datetime, timezone
from math import atan2, cos, radians, sin, sqrt
from pathlib import Path

from app.domain.planner import scope
from app.models import Place
from app.repositories.national_places import _convert, _destination_center
from scripts.snapshot_metadata import upsert_destination

TARGET = Path(__file__).resolve().parents[1] / "app/data/national-osm-snapshot.json"

NOISE_EXACT_NAMES = {
    "entrance",
    "exit",
    "view towards the river",
    "path down",
    "sunset",
    "wooden bridge",
    "sunset boat",
    "above sky view",
    "free waterfall entrance!",
    "rice field view",
    "small night market for food",
    "shoes and bags shopping street",
    "chinese food street",
    "night street food",
    "old town",
    "china town",
    "eating courts",
    "grilled fish",
    "gado gado",
    "nasi campur",
    "rumah makan",
    "caffetaria",
    "cafeteria",
    "warung",
    "warung makan",
    "warung warung",
    "restoran",
    "restaurant",
    "cafe",
    "kafe",
    "warkop",
    "hotel",
    "homestay",
    "guest house",
    "guesthouse",
    "losmen",
    "taman",
    "toko",
    "atm",
    "toilet",
    "wc",
    "parkir",
    "unp",
    "bok",
    "test",
    "atraction",
    "attraction",
    "qth.",
    "my qth.",
    "kdo 12",
    "c 2301",
    "5gx",
    "bsp",
    "ack",
    "raw",
    "swarm",
    "themis",
    "garuda",
    "globe",
    "lontar",
    "petukangan",
    "sabarrh",
    "sragih",
    "kemere",
    "batuporon",
    "dulasim",
    "soenarijadi",
    "darmo sugondo",
    "k. h. noersjamsi",
    "k. ibrahim tamim",
    "lek ulin",
    "graha fatma",
    "kiw edge",
    "activity center",
    "red square",
    "lapjo fisip",
    "alun-alun mini",
    "bundaran air mancur",
    "bundaran its",
    "monumen titik nol its",
    "panser m-8",
    "patung ondel-ondel",
    "patung dinosaurus",
    "ganesha statue",
    "kolam ikan fountain",
    "kuul stufff lampe",
    "wave coworking",
    "sea vu play",
    "pusa theater",
    "kuta jin legian",
    "santo paulus kulibul",
    "egioto.com",
    "flyover pelangi antapani",
    "gedung denzibang",
    "saritem redlight disrtict",
    "ptdi factory tour bandros start",
    "kutipan pidi baiq",
    "kutipan m.a.w. brouwer",
    "dago car free day",
    "bank mandiri",
    "pt pp london sumatera",
    "pdam menara air tirtanadi",
    "gallery umsu",
    "kc panakukang",
    "kl tello baru",
    "petrokimia gresik",
    "wilmar gresik",
    "kwt guyub rukun",
    "timezone arcade",
    "kerta jaya billard",
    "celebrity ktv glamz",
    "orange karaoke",
    "de' gosbaster",
    "fish feeding riverside rasuna epicentrum",
    "markas gerunduk",
    "rumah senicoretan",
    "papan nama padang",
    "cheap warung with delicious food",
    "food stalls at afternoon",
    "airport wahrung",
    "3 wwii rusty tanks",
    "jayapura city sign",
    "81 cafe",
    "coconut stop",
    "gedung legiun vetran",
    "wisma tropodo jln. mahakam bo-03",
    "graffiti at dinoyo regency canal",
    "atrium tunjungan plaza tp 3",
    "pasar kaget masjid agung al-akbar",
    "reog dance",
    "rumah pintar",
    "kampung djoker",
    "abdoel gaffar pringgodigdo",
    "kastil cimon",
    "tugu suharto",
    "reddoorz",
    "mentawai surf",
    "pondok salero katering",
    "cfc ambacang padang",
    "fixme losmen",
    "asrama unp ku",
    "asrama haji sukolilo surabaya",
    "rumah susun umi",
    "perumahan pertamina no 6h",
    "kos putri nisa",
    "kontrakan fitri",
    "ina kost",
    "penginapan dan kost eksklusif mallengkeri",
    "kost ana",
    "palupi kost",
    "kos pojok",
    "kos brimob menoreh",
    "kfc",
    "cfc",
    "a&w",
    "rumah makan padang",
    "kantin garasi",
    "kantin mega rasa",
    # Surabaya Zoo individual animal cages / sub-exhibits
    "primata",
    "elang",
    "area outbond",
    "tunggang gajah",
    "area tunggang onta",
    "reptil",
    "pisces",
    "mamalia",
    "harimau putih",
    "harimau benggala",
    "singa",
    "kuda nil",
    "rusa bawean",
    "bekantan",
    "ungko",
    "panggung terbuka",
    "orangutan",
    "kids zoo",
    "siamang",
    "taman selfie",
    "merak",
    "burung air",
    "burung paruh bengkok",
    "julang mas",
    "jalak bali",
    "komodo",
    "burung onta",
    "zebra",
    "jerapah",
    "kasuari",
    "wallaby",
    "gagak",
    "ayam tertawa",
    "anoa",
    "rusa",
    "harimau sumatera",
    "beruang madu",
    "aviary",
    "area bermain anak",
}

NOISE_PREFIX_RE = re.compile(
    r"^(?:pintu masuk\b|gerbang\b|entrance\b|exit\b|papan nama\b|pos satpam\b|"
    r"cheap warung\b|food stalls? at\b|fixme\b|jalan\s+|jl\.?\s+|gang\s+|gg\.?\s+|"
    r"lapangan sepak bola\b|lapangan olahraga\b|lapangan swadaya\b|lapangan rungkut\b|"
    r"rth\s+|kc\s+|kl\s+|kantor\s+|bank\s+|pt\s+|pdam\s+)"
)
RESIDENTIAL_LODGING_RE = re.compile(
    r"\b(?:kost?|kontrakan|asrama|perumahan|rumah susun|indekos)\b"
)
_NAME_TOKEN_RE = re.compile(r"[a-z0-9]+")


def normalize_name(name: str) -> str:
    """Normalize a POI name for deduplication and typo correction."""
    cleaned = name.strip().casefold().replace("&", " dan ")
    tokens = _NAME_TOKEN_RE.findall(cleaned)
    normalized = " ".join(tokens)
    if normalized == "jembatan siti burbaya":
        return "jembatan siti nurbaya"
    return normalized


def _distance_meters(a, b) -> float:
    if a is None or b is None:
        return float("inf")
    la1, la2 = radians(a.lat), radians(b.lat)
    dl = radians(b.lat - a.lat)
    dn = radians(b.lng - a.lng)
    h = sin(dl / 2) ** 2 + cos(la1) * cos(la2) * sin(dn / 2) ** 2
    return 6371000 * 2 * atan2(sqrt(h), sqrt(max(0, 1 - h)))


def is_noise_place(place) -> tuple[bool, str | None]:
    """Return (is_noise, reason) for non-tourism, generic, or residential POIs."""
    name = place.name if isinstance(place, Place) else str(place.get("name", ""))
    kind = place.kind if isinstance(place, Place) else str(place.get("kind", ""))
    stripped = name.strip()
    low = stripped.casefold()
    if len(low) <= 3:
        return True, "short_name"
    if low in NOISE_EXACT_NAMES:
        return True, "generic_or_non_tourism"
    if NOISE_PREFIX_RE.match(low):
        return True, "noise_prefix"
    if kind == "lodging" and RESIDENTIAL_LODGING_RE.search(low):
        return True, "residential_lodging"
    if kind != "lodging" and re.match(r"^hotel\s+", low):
        return True, "lodging_as_attraction"
    return False, None


def enrich_place_metadata(place: Place) -> Place:
    """Normalize known OSM typos and enrich beach/staycation categories from verified names."""
    updated = place.model_copy(deep=True)
    categories = list(updated.categories)
    low = updated.name.strip().casefold()
    if low == "jembatan siti burbaya":
        updated.name = "Jembatan Siti Nurbaya"
        for cat in ("culture", "attraction"):
            if cat not in categories:
                categories.append(cat)
    if updated.kind == "attraction" and re.search(r"\b(?:pantai|beach)\b", low):
        for cat in ("beach", "nature"):
            if cat not in categories:
                categories.append(cat)
    if updated.kind == "attraction" and re.search(
        r"\b(?:spa|reflexology|pemandian|hot spring|wellness|resort|glamping|sanctuary|retreat)\b",
        low,
    ):
        if "staycation" not in categories:
            categories.append("staycation")
    if updated.kind == "lodging" and re.search(
        r"\b(?:resort|villa|chalet|bungalow|cottage|glamping)\b", low
    ):
        if "staycation" not in categories:
            categories.append("staycation")
    updated.categories = list(dict.fromkeys(categories))
    return updated


def _quality_sort_key(place: Place):
    has_address = 1 if place.address else 0
    has_hours = 1 if place.openingWindows is not None else 0
    has_price = 1 if any(pr.amountIdr is not None for pr in place.prices) else 0
    is_osm = 0 if place.id.startswith("osm-curated-") else 1
    return (
        -has_address,
        -has_hours,
        -has_price,
        -len(place.categories),
        -is_osm,
        len(place.id),
        place.id,
    )


def _near_duplicate_winner(a: Place, b: Place) -> Place | None:
    if a.kind != b.kind:
        return None
    distance = _distance_meters(a.coordinates, b.coordinates)
    if distance > 300:
        return None
    tokens_a = set(normalize_name(a.name).split())
    tokens_b = set(normalize_name(b.name).split())
    if not tokens_a or not tokens_b:
        return None
    if tokens_a < tokens_b:
        return b
    if tokens_b < tokens_a:
        return a
    if (
        distance <= 50
        and len(tokens_a) >= 4
        and len(tokens_a & tokens_b) >= len(tokens_a) - 1
    ):
        return min((a, b), key=_quality_sort_key)
    return None


def clean_places(places: list[Place]) -> tuple[list[Place], dict]:
    """Filter noise POIs, enrich metadata, and deduplicate exact and near-duplicate entries."""
    noise_reasons: dict[str, int] = {}
    removed_sample: list[str] = []
    surviving: list[Place] = []

    for place in places:
        is_noise, reason = is_noise_place(place)
        if is_noise:
            noise_reasons[reason] = noise_reasons.get(reason, 0) + 1
            if len(removed_sample) < 15:
                removed_sample.append(f"{place.name} ({reason})")
            continue
        surviving.append(enrich_place_metadata(place))

    removed_noise_count = len(places) - len(surviving)

    # Exact (kind, normalized_name) deduplication
    grouped: dict[tuple[str, str], list[Place]] = {}
    for place in surviving:
        grouped.setdefault((place.kind, normalize_name(place.name)), []).append(place)

    exact_deduped: list[Place] = []
    removed_duplicate_count = 0
    for candidates in grouped.values():
        winner = min(candidates, key=_quality_sort_key)
        exact_deduped.append(winner)
        removed_duplicate_count += len(candidates) - 1

    # Near-duplicate deduplication within 300 m for subset/closely overlapping names
    final_places: list[Place] = []
    # Sort longer names first so richer names are kept when subset overlap exists
    ordered = sorted(
        exact_deduped,
        key=lambda p: (-len(normalize_name(p.name).split()), _quality_sort_key(p)),
    )
    for candidate in ordered:
        duplicate_found = False
        for idx, existing in enumerate(final_places):
            winner = _near_duplicate_winner(existing, candidate)
            if winner is not None:
                final_places[idx] = winner
                removed_duplicate_count += 1
                duplicate_found = True
                break
        if not duplicate_found:
            final_places.append(candidate)

    audit = {
        "inputCount": len(places),
        "outputCount": len(final_places),
        "removedNoiseCount": removed_noise_count,
        "removedDuplicateCount": removed_duplicate_count,
        "noiseReasons": noise_reasons,
        "removedSample": removed_sample,
    }
    return final_places, audit


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--clean-existing", action="store_true")
    parser.add_argument("city", nargs="?")
    parser.add_argument("lat", nargs="?", type=float)
    parser.add_argument("lng", nargs="?", type=float)
    parser.add_argument("raw_json", nargs="?", type=Path)
    args = parser.parse_args()

    if args.clean_existing:
        snapshot = json.loads(TARGET.read_text(encoding="utf-8"))
        now = datetime.now(timezone.utc).isoformat()
        for area in snapshot.get("destinations", []):
            places = [Place.model_validate(p) for p in area.get("places", [])]
            cleaned, audit_info = clean_places(places)
            area["places"] = [p.model_dump(mode="json") for p in cleaned]
            area["cleaningAudit"] = {
                **area.get("cleaningAudit", {}),
                **audit_info,
            }
        snapshot["updatedAt"] = now
        TARGET.write_text(
            json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"Cleaned {len(snapshot.get('destinations', []))} destinations")
        return

    if not all([args.city, args.lat is not None, args.lng is not None, args.raw_json]):
        parser.error(
            "CITY LAT LNG RAW_JSON are required unless --clean-existing is passed"
        )

    destination_id = f"osm-{round(args.lat * 100000)}_{round(args.lng * 100000)}"
    _destination_center(destination_id)
    raw = json.loads(args.raw_json.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("elements"), list):
        raise ValueError("Expected an Overpass JSON response with elements")
    by_id = {}
    for element in raw["elements"]:
        place = _convert(element, destination_id)
        if place and scope(place.coordinates, destination_id):
            by_id[place.id] = place
    cleaned, audit_info = clean_places(list(by_id.values()))
    if not any(p.kind == "lodging" for p in cleaned):
        raise ValueError("Snapshot needs at least one hotel")
    if not any(p.kind == "attraction" for p in cleaned):
        raise ValueError("Snapshot needs at least one attraction")
    snapshot = json.loads(TARGET.read_text(encoding="utf-8"))
    upsert_destination(
        snapshot,
        {
            "name": args.city,
            "destinationId": destination_id,
            "center": {"lat": args.lat, "lng": args.lng},
            "places": [p.model_dump(mode="json") for p in cleaned],
            "cleaningAudit": audit_info,
        },
        datetime.now(timezone.utc).isoformat(),
    )
    TARGET.write_text(
        json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        f"{args.city}: {len(cleaned)} places, "
        f"{sum(p.kind == 'lodging' for p in cleaned)} hotels"
    )


if __name__ == "__main__":
    main()
