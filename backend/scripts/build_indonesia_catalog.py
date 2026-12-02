"""Build 1-Indonesia divisions index and optional national Supabase catalog from Overture Maps.

Usage:
  1. Generate local 1-Indonesia divisions index (provinces, regencies/cities, localities):
       python -m scripts.build_indonesia_catalog
  2. Export all Indonesian tourism/food/lodging POIs from Overture Maps:
       python -m scripts.build_indonesia_catalog --with-places --output indonesia_places.jsonl
  3. Upload divisions & places to Supabase (requires SUPABASE_SERVICE_ROLE_KEY in backend/.env):
       python -m scripts.build_indonesia_catalog --with-places --upload-supabase
"""

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv

from app.domain.planner import scope
from app.models import Place
from app.repositories.national_places import _unknown
from scripts.enrich_national_catalog import (
    _JUNK_NAME,
    _latest_overture_release,
    _map_overture_category,
)

ROOT = Path(__file__).resolve().parents[2]
DIVISIONS_PATH = ROOT / "backend/app/data/indonesia-divisions.json"


def fetch_indonesia_divisions(release=None, include_localities=False):
    import duckdb

    rel = release or _latest_overture_release()
    div_path = (
        f"s3://overturemaps-us-west-2/release/{rel}/theme=divisions/type=division/*"
    )
    subtypes = (
        "('region', 'county', 'locality')"
        if include_localities
        else "('region', 'county')"
    )
    print(
        f"Fetching Indonesia divisions {subtypes} from Overture ({rel})...", flush=True
    )
    con = duckdb.connect()
    con.execute(
        "INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; "
        "SET preserve_insertion_order=false; SET memory_limit='1500MB'; SET threads=4;"
    )
    rows = con.execute(
        f"""
        SELECT id, subtype, names.primary, names.common,
               bbox.xmin, bbox.xmax, bbox.ymin, bbox.ymax,
               hierarchies
        FROM read_parquet('{div_path}', hive_partitioning=1)
        WHERE country = 'ID'
          AND subtype IN {subtypes}
          AND names.primary IS NOT NULL
        """
    ).fetchall()

    items = []
    seen = set()
    rank = {"county": 0, "region": 1, "locality": 2}
    for (
        oid,
        subtype,
        primary,
        common_names,
        xmin,
        xmax,
        ymin,
        ymax,
        hierarchies,
    ) in rows:
        name = " ".join((primary or "").strip().split())
        if (
            not name
            or len(name) < 2
            or len(name) > 100
            or any(ch.isdigit() for ch in name)
        ):
            continue
        if xmin is None or xmax is None or ymin is None or ymax is None:
            continue
        lat = round((float(ymin) + float(ymax)) / 2.0, 5)
        lng = round((float(xmin) + float(xmax)) / 2.0, 5)
        if not (-11.5 <= lat <= 6.5 and 94.0 <= lng <= 142.0):
            continue
        region_name = None
        if isinstance(hierarchies, list) and hierarchies:
            first_h = hierarchies[0] if isinstance(hierarchies[0], list) else []
            for entry in first_h:
                if isinstance(entry, dict) and entry.get("subtype") == "region":
                    region_name = entry.get("name")
                    break
        aliases = []
        if isinstance(common_names, dict):
            for lang in ("id", "en"):
                val = common_names.get(lang)
                if isinstance(val, str) and val.strip() and val.strip() != name:
                    aliases.append(val.strip())
        # Strip common Indonesian administrative prefixes as search aliases
        stripped = re.sub(
            r"^(?:Kota|Kabupaten|Provinsi)\s+", "", name, flags=re.I
        ).strip()
        if stripped and stripped != name and stripped not in aliases:
            aliases.append(stripped)

        did = f"osm-{round(lat * 100000)}_{round(lng * 100000)}"
        dedup_key = (name.casefold(), subtype)
        if dedup_key in seen:
            continue
        seen.add(dedup_key)
        items.append(
            {
                "id": oid,
                "name": name,
                "aliases": aliases[:4],
                "subtype": subtype,
                "regionName": region_name,
                "destinationId": did,
                "center": {"lat": lat, "lng": lng},
            }
        )
    items.sort(key=lambda x: (rank.get(x["subtype"], 9), x["name"]))
    return {
        "source": f"Overture Maps Foundation Divisions ({rel}, CDLA-Permissive-2.0)",
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "count": len(items),
        "divisions": items,
    }


def export_indonesia_places(output_path: Path, release=None):
    import duckdb

    rel = release or _latest_overture_release()
    ovt_path = f"s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*"
    print(f"Fetching all Indonesia places from Overture ({rel})...", flush=True)
    con = duckdb.connect()
    con.execute(
        "INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; "
        "SET preserve_insertion_order=false; SET memory_limit='2GB'; SET threads=4;"
    )
    cur = con.execute(
        f"""
        SELECT id, names.primary, taxonomy.primary, taxonomy.hierarchy,
               confidence, addresses[1].freeform, addresses[1].locality,
               bbox.xmin, bbox.ymin
        FROM read_parquet('{ovt_path}', hive_partitioning=1)
        WHERE bbox.xmin BETWEEN 94.5 AND 141.5
          AND bbox.ymin BETWEEN -11.5 AND 6.5
          AND confidence >= 0.72
          AND (operating_status IS NULL OR operating_status = 'open')
          AND names.primary IS NOT NULL
        """
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    written = 0
    with output_path.open("w", encoding="utf-8") as fh:
        while True:
            batch = cur.fetchmany(2000)
            if not batch:
                break
            for (
                oid,
                name,
                prim,
                hier,
                _conf,
                freeform,
                locality,
                lon_val,
                lat_val,
            ) in batch:
                name_str = (name or "").strip()
                if not name_str or len(name_str) <= 3 or _JUNK_NAME.match(name_str):
                    continue
                kind, cats, basis = _map_overture_category(name_str, prim, hier)
                if not kind:
                    continue
                lat = float(lat_val)
                lng = float(lon_val)
                did = f"osm-{round(lat * 100000)}_{round(lng * 100000)}"
                clean_id = re.sub(r"[^a-zA-Z0-9_-]", "", oid)[:80]
                ref = f"https://overturemaps.org/places/{clean_id}"
                addr = (
                    ", ".join(
                        x.strip() for x in (freeform, locality) if x and x.strip()
                    )
                    or None
                )
                ev = {
                    "sourceType": "curated",
                    "sourceRef": ref,
                    "checkedAt": None,
                    "status": "estimated",
                }
                try:
                    place = Place.model_validate(
                        {
                            "id": f"ovt-{clean_id}",
                            "name": name_str[:1000],
                            "destinationId": did,
                            "coordinates": {"lat": lat, "lng": lng},
                            "address": addr[:1000] if addr else None,
                            "categories": cats,
                            "kind": kind,
                            "visitDurationMin": (
                                60
                                if kind == "food"
                                else 90
                                if kind == "attraction"
                                else 1
                            ),
                            "durationEvidence": {
                                "sourceType": "curated",
                                "sourceRef": "Planning estimate; not an Overture visit duration",
                                "checkedAt": None,
                                "status": "estimated",
                            },
                            "openingWindows": None,
                            "dateExceptions": [],
                            "prices": [
                                {
                                    "amountIdr": None,
                                    "basis": basis,
                                    "evidence": _unknown(),
                                }
                            ],
                            "openingEvidence": _unknown(),
                            "locationEvidence": ev,
                            "identityEvidence": ev,
                            "isLocalBusiness": None,
                            "localBusinessEvidence": _unknown(),
                            "googlePlaceId": None,
                        }
                    )
                except (ValueError, TypeError):
                    continue
                if scope(place.coordinates, did):
                    fh.write(
                        json.dumps(
                            {
                                "place_id": place.id,
                                "destination_id": did,
                                "lat": lat,
                                "lng": lng,
                                "kind": place.kind,
                                "place": place.model_dump(mode="json"),
                            },
                            ensure_ascii=False,
                        )
                        + "\n"
                    )
                    written += 1
    print(f"Exported {written} Indonesia places to {output_path}.", flush=True)
    return written


def _supabase_upsert(url: str, service_key: str, table: str, rows: list[dict]):
    req = Request(
        f"{url.rstrip('/')}/rest/v1/{table}",
        data=json.dumps(rows, ensure_ascii=False).encode("utf-8"),
        headers={
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates",
        },
        method="POST",
    )
    with urlopen(req, timeout=20) as resp:
        return resp.status


def upload_to_supabase(divisions_payload: dict, places_jsonl: Path | None):
    url = os.getenv("TRPIN_SUPABASE_URL") or os.getenv("SUPABASE_URL", "")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not service_key:
        raise RuntimeError(
            "TRPIN_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in backend/.env for upload."
        )
    div_rows = [
        {
            "id": d["id"],
            "name": d["name"],
            "aliases": d["aliases"],
            "subtype": d["subtype"],
            "region_name": d["regionName"],
            "destination_id": d["destinationId"],
            "lat": d["center"]["lat"],
            "lng": d["center"]["lng"],
        }
        for d in divisions_payload["divisions"]
    ]
    for i in range(0, len(div_rows), 500):
        _supabase_upsert(url, service_key, "indonesia_divisions", div_rows[i : i + 500])
    print(f"Uploaded {len(div_rows)} divisions to Supabase.", flush=True)

    if places_jsonl and places_jsonl.exists():
        batch = []
        uploaded = 0
        with places_jsonl.open("r", encoding="utf-8") as fh:
            for line in fh:
                if not line.strip():
                    continue
                batch.append(json.loads(line))
                if len(batch) >= 500:
                    _supabase_upsert(url, service_key, "indonesia_places", batch)
                    uploaded += len(batch)
                    batch = []
        if batch:
            _supabase_upsert(url, service_key, "indonesia_places", batch)
            uploaded += len(batch)
        print(f"Uploaded {uploaded} places to Supabase.", flush=True)


def main():
    load_dotenv(ROOT / "backend/.env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all-localities", action="store_true")
    parser.add_argument("--with-places", action="store_true")
    parser.add_argument("--upload-supabase", action="store_true")
    parser.add_argument(
        "--output",
        default=str(ROOT / "backend/app/data/indonesia-places.jsonl"),
    )
    args = parser.parse_args()

    release = _latest_overture_release()
    divisions = fetch_indonesia_divisions(
        release=release,
        include_localities=args.all_localities,
    )
    DIVISIONS_PATH.write_text(
        json.dumps(divisions, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(
        f"Saved {divisions['count']} Indonesia divisions to {DIVISIONS_PATH}.",
        flush=True,
    )

    places_path = Path(args.output) if args.with_places else None
    if args.with_places:
        export_indonesia_places(places_path, release=release)

    if args.upload_supabase:
        try:
            upload_to_supabase(divisions, places_path)
        except (HTTPError, URLError, RuntimeError) as exc:
            print(f"Supabase upload skipped/failed: {exc}", flush=True)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
