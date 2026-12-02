"""Export reviewed national snapshot as small, owner-run Supabase SQL batches."""

import argparse
import hashlib
import json
from pathlib import Path

from app.models import Place

SNAPSHOT = Path(__file__).resolve().parents[1] / "app/data/national-osm-snapshot.json"


def export(output_dir: Path) -> tuple[str, int]:
    entries = json.loads(SNAPSHOT.read_text(encoding="utf-8"))["destinations"]
    canonical = json.dumps(
        entries, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    )
    version = "national_osm_" + hashlib.sha256(canonical.encode()).hexdigest()[:16]
    output_dir.mkdir(parents=True, exist_ok=True)
    seen = set()
    count = 0
    for index, entry in enumerate(entries, 1):
        places = [Place.model_validate(place) for place in entry["places"]]
        if not places or any(
            place.destinationId != entry["destinationId"] for place in places
        ):
            raise ValueError("Snapshot area is empty or has mismatched destination IDs")
        ids = {place.id for place in places}
        if len(ids) != len(places) or seen & ids:
            raise ValueError("Snapshot contains duplicate place IDs")
        seen.update(ids)
        payload = json.dumps(
            [place.model_dump(mode="json") for place in places],
            ensure_ascii=True,
            separators=(",", ":"),
        ).replace("'", "''")
        sql = (
            "begin;\n"
            "insert into public.tripin_national_place_catalog (dataset_version, place)\n"
            f"select '{version}', value from jsonb_array_elements('{payload}'::jsonb) value;\n"
            "commit;\n"
        )
        (output_dir / f"{index:02d}_national_seed.sql").write_text(
            sql, encoding="utf-8"
        )
        count += len(places)
    return version, count


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output_dir", type=Path)
    args = parser.parse_args()
    dataset_version, total = export(args.output_dir)
    print(f"{dataset_version}: {total} places in generated SQL batches")
