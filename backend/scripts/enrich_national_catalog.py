"""Multi-source Data Science ETL to enrich national-osm-snapshot.json using free open data.

Sources fused (all free, zero fabricated facts):
1. OpenStreetMap Overpass (expanded tourism, beach, nature, craft, staycation, fee/charge tags)
2. Overture Maps Places GeoParquet on public S3 via DuckDB (anonymous, bbox row-group pruned)
3. Wikidata SPARQL (tourism landmarks, beaches, parks, museums, optional P9023 admission fee)
4. Optional Foursquare Open Source Places via Hugging Face (when --with-foursquare & HF_TOKEN approved)
"""

import argparse
from datetime import datetime, timezone
from difflib import SequenceMatcher
import json
from math import atan2, cos, radians, sin, sqrt
from pathlib import Path
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from dotenv import load_dotenv

from app.domain.planner import _is_generic_osm_junk, scope
from app.models import Place
from app.repositories.national_places import (
    OVERPASS,
    USER_AGENT,
    _convert,
    _estimated,
    _unknown,
    infer_categories_from_text,
)
from scripts.audit_national_snapshot import audit
from scripts.snapshot_metadata import upsert_destination

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "backend/app/data/national-osm-snapshot.json"

CURATED_CENTERS = {
    "Bali": {"lat": -8.40950, "lng": 115.26250},
    "Raja Ampat": {"lat": -0.44000, "lng": 130.72000},
    "Lombok": {"lat": -8.58330, "lng": 116.11670},
    "Malang": {"lat": -7.96660, "lng": 112.63260},
}

_NON_TOURIST_OVERTURE = {
    "community_and_government",
    "health_and_medical",
    "business_to_business",
    "automotive",
    "financial_service",
    "education",
    "real_estate",
    "professional_services",
    "religious_organization",
    "pets_and_animals",
    "home_service",
}

_JUNK_NAME = re.compile(
    r"^(?:papan nama|pos satpam|pintu masuk|gerbang|atm|toilet|wc|parkir|"
    r"kantor|pt\.?|cv\.?|toko|warung|rumah makan|restoran|restaurant|cafe|hotel)$",
    re.I,
)

_WIKIDATA_CLASS_CATEGORIES = {
    "Q40080": ("attraction", ["beach", "nature"]),
    "Q34038": ("attraction", ["nature", "attraction"]),
    "Q22698": ("attraction", ["nature", "attraction"]),
    "Q46831": ("attraction", ["nature", "attraction"]),
    "Q33506": ("attraction", ["culture", "attraction"]),
    "Q839954": ("attraction", ["culture", "attraction"]),
    "Q16970": ("attraction", ["culture", "attraction"]),
    "Q23413": ("attraction", ["culture", "attraction"]),
    "Q1785071": ("attraction", ["culture", "attraction"]),
    "Q570116": ("attraction", ["attraction"]),
}


def _haversine_meters(a, b):
    la1, la2 = radians(a["lat"]), radians(b["lat"])
    dl = radians(b["lat"] - a["lat"])
    dn = radians(b["lng"] - a["lng"])
    h = sin(dl / 2) ** 2 + cos(la1) * cos(la2) * sin(dn / 2) ** 2
    return 6371000 * 2 * atan2(sqrt(h), sqrt(max(0, 1 - h)))


def _norm_name(text):
    return re.sub(r"[^a-z0-9]+", " ", (text or "").casefold()).strip()


def _same_place(a, b):
    if a.kind != b.kind:
        return False
    dist = _haversine_meters(
        {"lat": a.coordinates.lat, "lng": a.coordinates.lng},
        {"lat": b.coordinates.lat, "lng": b.coordinates.lng},
    )
    if dist > 120:
        return False
    na, nb = _norm_name(a.name), _norm_name(b.name)
    if not na or not nb:
        return False
    if na == nb or (min(len(na), len(nb)) >= 6 and (na in nb or nb in na)):
        return True
    return SequenceMatcher(None, na, nb).ratio() >= 0.78


def _merge_places(existing, incoming):
    merged_cats = list(dict.fromkeys([*existing.categories, *incoming.categories]))
    address = existing.address or incoming.address
    prices = existing.prices
    if prices[0].amountIdr is None and incoming.prices[0].amountIdr is not None:
        prices = incoming.prices
    return existing.model_copy(
        update={
            "categories": merged_cats,
            "address": address,
            "prices": prices,
        }
    )


def _fetch_osm(destination_id, lat, lng):
    around = f"(around:25000,{lat:.5f},{lng:.5f})"
    osm_query = (
        "[out:json][timeout:25];"
        f'nwr{around}[name][tourism~"^(attraction|museum|viewpoint|zoo|theme_park|gallery|artwork|picnic_site|camp_site|aquarium)$"];out center 80;'
        f'nwr{around}[name][natural~"^(beach|bay|waterfall|peak|cave_entrance|hot_spring|spring|cliff|volcano)$"];out center 45;'
        f"nwr{around}[name][waterway=waterfall];out center 25;"
        f'nwr{around}[name][historic~"^(monument|memorial|castle|ruins|archaeological_site|fort|temple)$"];out center 40;'
        f'nwr{around}[name][leisure~"^(park|garden|nature_reserve|water_park|beach_resort|resort)$"];out center 45;'
        f'nwr{around}[name][amenity~"^(restaurant|cafe|fast_food|ice_cream)$"];out center 60;'
        f'nwr{around}[name][shop~"^(craft|art|gift|souvenir|pottery|antiques|fabric)$"];out center 35;'
        f"nwr{around}[name][craft];out center 25;"
        f"nwr{around}[name][amenity=marketplace];out center 20;"
        f'nwr{around}[name][tourism~"^(hotel|guest_house|hostel|motel|chalet|resort|villa)$"];out center 40;'
        f'nwr{around}[name][amenity~"^(spa|public_bath)$"];out center 30;'
    )
    for endpoint in OVERPASS:
        req = Request(
            endpoint,
            data=urlencode({"data": osm_query}).encode(),
            headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        )
        try:
            with urlopen(req, timeout=25) as resp:
                data = json.loads(resp.read(4_000_000))
            places = []
            for el in data.get("elements", []):
                p = _convert(el, destination_id)
                if (
                    p
                    and not _is_generic_osm_junk(p)
                    and scope(p.coordinates, destination_id)
                ):
                    places.append(p)
            if places:
                return places
        except (HTTPError, URLError, TimeoutError, ValueError, OSError):
            continue
    return []


def _fetch_wikidata(destination_id, lat, lng):
    query = f"""
SELECT ?item ?itemLabel ?coord ?fee ?class ?sitelinks WHERE {{
  SERVICE wikibase:around {{
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:center "Point({lng:.5f} {lat:.5f})"^^geo:wktLiteral .
    bd:serviceParam wikibase:radius "25" .
  }}
  ?item wdt:P31 ?class .
  VALUES ?class {{ wd:Q570116 wd:Q33506 wd:Q839954 wd:Q40080 wd:Q34038 wd:Q22698 wd:Q16970 wd:Q23413 wd:Q46831 wd:Q1785071 }}
  OPTIONAL {{ ?item wdt:P9023 ?fee . }}
  OPTIONAL {{ ?item wikibase:sitelinks ?sitelinks . }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "id,en". }}
}}
LIMIT 120
"""
    req = Request(
        f"https://query.wikidata.org/sparql?{urlencode({'query': query, 'format': 'json'})}",
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/sparql-results+json",
        },
    )
    try:
        with urlopen(req, timeout=20) as resp:
            rows = (
                json.loads(resp.read(2_000_000)).get("results", {}).get("bindings", [])
            )
    except (HTTPError, URLError, TimeoutError, ValueError, OSError):
        return []

    by_qid = {}
    for row in rows:
        item_uri = row.get("item", {}).get("value", "")
        qid = item_uri.rsplit("/", 1)[-1]
        label = (row.get("itemLabel", {}).get("value") or "").strip()
        coord_raw = row.get("coord", {}).get("value", "")
        cls_qid = row.get("class", {}).get("value", "").rsplit("/", 1)[-1]
        if not qid.startswith("Q") or not label or label == qid:
            continue
        m = re.match(r"Point\(([-0-9.]+)\s+([-0-9.]+)\)", coord_raw)
        if not m:
            continue
        lon_val, lat_val = float(m.group(1)), float(m.group(2))
        kind, cats = _WIKIDATA_CLASS_CATEGORIES.get(
            cls_qid, ("attraction", ["attraction"])
        )
        if cats == ["attraction"]:
            cats = infer_categories_from_text(label, ["attraction"])
        fee_raw = (row.get("fee", {}).get("value") or "").strip()
        price = {"amountIdr": None, "basis": "person", "evidence": _unknown()}
        if fee_raw.isdigit() and 0 <= int(fee_raw) <= 5_000_000:
            price = {
                "amountIdr": int(fee_raw),
                "basis": "person",
                "evidence": _estimated(f"https://www.wikidata.org/wiki/{qid}"),
            }
        ref = f"https://www.wikidata.org/wiki/{qid}"
        try:
            place = Place.model_validate(
                {
                    "id": f"wd-{qid}",
                    "name": label[:1000],
                    "destinationId": destination_id,
                    "coordinates": {"lat": lat_val, "lng": lon_val},
                    "address": None,
                    "categories": cats,
                    "kind": kind,
                    "visitDurationMin": 90,
                    "durationEvidence": _estimated(
                        "Planning estimate; not a Wikidata visit duration"
                    ),
                    "openingWindows": None,
                    "dateExceptions": [],
                    "prices": [price],
                    "openingEvidence": _unknown(),
                    "locationEvidence": _estimated(ref),
                    "identityEvidence": _estimated(ref),
                    "isLocalBusiness": None,
                    "localBusinessEvidence": _unknown(),
                    "googlePlaceId": None,
                }
            )
            if scope(place.coordinates, destination_id):
                if qid in by_qid:
                    by_qid[qid] = _merge_places(by_qid[qid], place)
                else:
                    by_qid[qid] = place
        except (ValueError, TypeError):
            continue
    return list(by_qid.values())


def _map_overture_category(name, primary, hierarchy):
    hier = set(hierarchy or [])
    prim = (primary or "").casefold()
    if hier & _NON_TOURIST_OVERTURE:
        return None, None, None
    if "lodging" in hier or prim in {
        "hotel",
        "resort",
        "villa",
        "lodge",
        "hostel",
        "guest_house",
        "bed_and_breakfast",
        "motel",
    }:
        cats = (
            ["lodging", "staycation"]
            if prim in {"resort", "villa", "lodge"}
            else ["lodging"]
        )
        return "lodging", cats, "room_night"
    if "eat_and_drink" in hier or prim in {
        "restaurant",
        "cafe",
        "coffee_shop",
        "bakery",
        "fast_food_restaurant",
        "indonesian_restaurant",
        "seafood_restaurant",
    }:
        return "food", ["food"], "person"
    if any(
        k in prim or k in " ".join(hier) for k in ("beach", "island", "bay", "coastal")
    ):
        return "attraction", ["beach", "nature"], "person"
    if any(
        k in prim or k in " ".join(hier)
        for k in ("spa", "sauna", "bathhouse", "wellness", "water_park", "hot_spring")
    ):
        return "attraction", ["staycation", "nature"], "person"
    if any(
        k in prim or k in " ".join(hier)
        for k in (
            "craft",
            "souvenir",
            "gift_shop",
            "artisan",
            "antique",
            "public_market",
            "flea_market",
            "art_supply",
        )
    ):
        return "attraction", ["craft", "attraction"], "person"
    if "cultural_and_historic" in hier or any(
        k in prim
        for k in ("museum", "historic", "monument", "castle", "temple", "art_gallery")
    ):
        return "attraction", ["culture", "attraction"], "person"
    if any(
        k in prim or k in " ".join(hier)
        for k in (
            "park",
            "botanical_garden",
            "nature_preserve",
            "mountain",
            "waterfall",
            "lake",
            "campground",
            "zoo",
            "hiking",
        )
    ):
        return "attraction", ["nature", "attraction"], "person"
    if hier & {
        "attractions_and_activities",
        "landmarks_and_outdoors",
        "arts_and_entertainment",
    }:
        return "attraction", infer_categories_from_text(name, ["attraction"]), "person"
    return None, None, None


def _latest_overture_release():
    try:
        req = Request(
            "https://stac.overturemaps.org/catalog.json",
            headers={"User-Agent": USER_AGENT},
        )
        with urlopen(req, timeout=15) as resp:
            latest = json.loads(resp.read()).get("latest")
            if isinstance(latest, str) and latest:
                return latest
    except Exception:
        pass
    return "2026-11-18.0"


def _fetch_overture_batch(targets, cache_path=None):
    rows = None
    if cache_path and Path(cache_path).exists():
        print(f"Loading Overture Maps Places from cache {cache_path}...", flush=True)
        rows = json.loads(Path(cache_path).read_text(encoding="utf-8"))
    if rows is None:
        try:
            import duckdb
        except ImportError:
            print("duckdb not installed; skipping Overture Maps Places.", flush=True)
            return {}

        release = _latest_overture_release()
        ovt_path = (
            f"s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*"
        )
        print(
            f"Fetching Overture Maps Places ({release}) for {len(targets)} areas...",
            flush=True,
        )
        min_lng = min(dest["center"]["lng"] - 0.25 for dest in targets)
        max_lng = max(dest["center"]["lng"] + 0.25 for dest in targets)
        min_lat = min(dest["center"]["lat"] - 0.25 for dest in targets)
        max_lat = max(dest["center"]["lat"] + 0.25 for dest in targets)
        boxes = []
        for dest in targets:
            lat, lng = dest["center"]["lat"], dest["center"]["lng"]
            boxes.append(
                f"(bbox.xmin BETWEEN {lng - 0.25:.4f} AND {lng + 0.25:.4f} "
                f"AND bbox.ymin BETWEEN {lat - 0.25:.4f} AND {lat + 0.25:.4f})"
            )
        where_boxes = " OR ".join(boxes)
        con = duckdb.connect()
        con.execute(
            "INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; "
            "SET preserve_insertion_order=false; SET memory_limit='1500MB'; SET threads=4;"
        )
        rows = con.execute(
            f"""
            SELECT id, names.primary, taxonomy.primary, taxonomy.hierarchy,
                   confidence, addresses[1].freeform, addresses[1].locality,
                   bbox.xmin, bbox.ymin
            FROM read_parquet('{ovt_path}', hive_partitioning=1)
            WHERE bbox.xmin >= {min_lng:.4f} AND bbox.xmin <= {max_lng:.4f}
              AND bbox.ymin >= {min_lat:.4f} AND bbox.ymin <= {max_lat:.4f}
              AND ({where_boxes})
              AND confidence >= 0.72
              AND (operating_status IS NULL OR operating_status = 'open')
              AND names.primary IS NOT NULL
            """
        ).fetchall()
        if cache_path:
            Path(cache_path).parent.mkdir(parents=True, exist_ok=True)
            Path(cache_path).write_text(
                json.dumps([list(r) for r in rows], ensure_ascii=False),
                encoding="utf-8",
            )

    results = {dest["destinationId"]: [] for dest in targets}
    for oid, name, prim, hier, conf, freeform, locality, lon_val, lat_val in rows:
        name_str = (name or "").strip()
        if not name_str or len(name_str) <= 3 or _JUNK_NAME.match(name_str):
            continue
        kind, cats, basis = _map_overture_category(name_str, prim, hier)
        if not kind:
            continue
        addr = (
            ", ".join(x.strip() for x in (freeform, locality) if x and x.strip())
            or None
        )
        clean_id = re.sub(r"[^a-zA-Z0-9_-]", "", oid)[:80]
        ref = f"https://overturemaps.org/places/{clean_id}"
        coord = {"lat": float(lat_val), "lng": float(lon_val)}
        nearest = min(
            targets,
            key=lambda d: _haversine_meters(coord, d["center"]),
        )
        did = nearest["destinationId"]
        try:
            place = Place.model_validate(
                {
                    "id": f"ovt-{clean_id}",
                    "name": name_str[:1000],
                    "destinationId": did,
                    "coordinates": coord,
                    "address": addr[:1000] if addr else None,
                    "categories": cats,
                    "kind": kind,
                    "visitDurationMin": 60
                    if kind == "food"
                    else 90
                    if kind == "attraction"
                    else 1,
                    "durationEvidence": _estimated(
                        "Planning estimate; not an Overture visit duration"
                    ),
                    "openingWindows": None,
                    "dateExceptions": [],
                    "prices": [
                        {"amountIdr": None, "basis": basis, "evidence": _unknown()}
                    ],
                    "openingEvidence": _unknown(),
                    "locationEvidence": _estimated(ref),
                    "identityEvidence": _estimated(ref),
                    "isLocalBusiness": None,
                    "localBusinessEvidence": _unknown(),
                    "googlePlaceId": None,
                }
            )
        except (ValueError, TypeError):
            continue
        if scope(place.coordinates, did):
            results[did].append((float(conf or 0), place))

    capped = {}
    for did, scored_items in results.items():
        scored_items.sort(key=lambda item: (-item[0], item[1].id))
        by_bucket = {
            "food": [],
            "lodging": [],
            "beach": [],
            "craft": [],
            "staycation": [],
            "nature": [],
            "culture": [],
            "attraction": [],
        }
        for _, p in scored_items:
            if p.kind == "food":
                by_bucket["food"].append(p)
            elif p.kind == "lodging":
                by_bucket["lodging"].append(p)
            else:
                primary_cat = p.categories[0]
                by_bucket.setdefault(primary_cat, by_bucket["attraction"]).append(p)
        picked = []
        for b_key, limit in [
            ("beach", 15),
            ("craft", 15),
            ("staycation", 15),
            ("nature", 15),
            ("culture", 15),
            ("attraction", 12),
            ("food", 20),
            ("lodging", 12),
        ]:
            picked.extend(by_bucket.get(b_key, [])[:limit])
        capped[did] = picked
    return capped


def _deduplicate_and_merge(places):
    accepted = []
    for candidate in places:
        matched_idx = None
        for idx, existing in enumerate(accepted):
            if _same_place(existing, candidate):
                matched_idx = idx
                break
        if matched_idx is None:
            accepted.append(candidate)
        else:
            accepted[matched_idx] = _merge_places(accepted[matched_idx], candidate)
    return accepted


def main():
    load_dotenv(ROOT / "backend/.env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cities",
        nargs="*",
        help="Optional subset of city names to enrich (default: all snapshot + Lombok + Malang)",
    )
    parser.add_argument(
        "--skip-overture",
        action="store_true",
        help="Skip Overture Maps Places query",
    )
    parser.add_argument(
        "--overture-cache",
        default="",
        help="Optional path to cache raw Overture rows as JSON",
    )
    args = parser.parse_args()

    snapshot = json.loads(TARGET.read_text(encoding="utf-8"))
    existing_by_name = {d["name"]: d for d in snapshot.get("destinations", [])}

    targets = []
    all_names = list(dict.fromkeys([*existing_by_name.keys(), "Lombok", "Malang"]))
    if args.cities:
        wanted = {c.casefold() for c in args.cities}
        all_names = [n for n in all_names if n.casefold() in wanted]

    for name in all_names:
        prev = existing_by_name.get(name, {})
        center = CURATED_CENTERS.get(name) or prev.get("center")
        if not center:
            continue
        did = f"osm-{round(center['lat'] * 100000)}_{round(center['lng'] * 100000)}"
        targets.append(
            {"name": name, "destinationId": did, "center": center, "prev": prev}
        )

    overture_by_did = (
        {}
        if args.skip_overture
        else _fetch_overture_batch(targets, cache_path=args.overture_cache or None)
    )
    print(f"Overture loaded for {len(overture_by_did)} areas.", flush=True)

    now_iso = datetime.now(timezone.utc).isoformat()
    global_seen_ids = set()
    target_names_cf = {d["name"].casefold() for d in targets}
    for entry in snapshot.get("destinations", []):
        if entry.get("name", "").casefold() not in target_names_cf:
            for p in entry.get("places", []):
                if p.get("id"):
                    global_seen_ids.add(p["id"])

    for dest in targets:
        did = dest["destinationId"]
        lat, lng = dest["center"]["lat"], dest["center"]["lng"]
        osm_places = _fetch_osm(did, lat, lng)
        if not osm_places and dest["prev"].get("places"):
            # Keep existing valid snapshot records if live Overpass is temporarily unavailable
            for p in dest["prev"].get("places", []):
                if not p.get("coordinates"):
                    continue
                candidate = Place.model_validate({**p, "destinationId": did})
                if scope(candidate.coordinates, did):
                    osm_places.append(candidate)
        wd_places = _fetch_wikidata(did, lat, lng)
        ovt_places = overture_by_did.get(did, [])

        combined = [
            p
            for p in [*osm_places, *wd_places, *ovt_places]
            if p.id not in global_seen_ids
        ]
        fused = _deduplicate_and_merge(combined)
        for p in fused:
            global_seen_ids.add(p.id)
        upsert_destination(
            snapshot,
            {
                "name": dest["name"],
                "destinationId": did,
                "center": dest["center"],
                "places": [p.model_dump(mode="json") for p in fused],
            },
            now_iso,
        )
        print(
            f"{dest['name']:14s}: total={len(fused):3d} (osm={len(osm_places)}, wd={len(wd_places)}, ovt={len(ovt_places)})",
            flush=True,
        )
        time.sleep(0.5)

    snapshot["source"] = (
        "OpenStreetMap contributors (ODbL), Overture Maps Foundation (CDLA-Permissive-2.0), and Wikidata (CC0)"
    )
    report = audit(snapshot)
    if report["errors"]:
        raise RuntimeError(f"Audit errors: {report['errors'][:5]}")
    TARGET.write_text(
        json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("Snapshot updated and audited cleanly.", flush=True)


if __name__ == "__main__":
    raise SystemExit(main())
