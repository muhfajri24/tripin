"""Report structural validity and known metadata in the bundled OSM extract."""

import json
from pathlib import Path

from app.domain.planner import scope
from app.models import Place
from app.repositories.national_places import _destination_center

TARGET = Path(__file__).resolve().parents[1] / "app/data/national-osm-snapshot.json"


def audit(snapshot):
    rows = []
    errors = []
    seen_ids = set()
    for area in snapshot.get("destinations", []):
        name = area.get("name", "")
        destination_id = area.get("destinationId", "")
        try:
            _destination_center(destination_id)
        except (ValueError, RuntimeError) as exc:
            errors.append(f"{name}: {exc}")
        counts = {
            "total": 0,
            "attraction": 0,
            "food": 0,
            "lodging": 0,
            "coordinates": 0,
            "openingHours": 0,
            "knownPrice": 0,
            "checkedIdentity": 0,
            "checkedLocalBusiness": 0,
        }
        for raw in area.get("places", []):
            try:
                place = Place.model_validate(raw)
            except ValueError as exc:
                errors.append(f"{name}: invalid place {raw.get('id')}: {exc}")
                continue
            if place.id in seen_ids:
                errors.append(f"{name}: duplicate place ID {place.id}")
            seen_ids.add(place.id)
            if place.destinationId != destination_id:
                errors.append(f"{name}: mismatched destination for {place.id}")
            if place.coordinates and not scope(place.coordinates, destination_id):
                errors.append(f"{name}: out-of-area coordinates for {place.id}")
            counts["total"] += 1
            counts[place.kind] = counts.get(place.kind, 0) + 1
            counts["coordinates"] += place.coordinates is not None
            counts["openingHours"] += place.openingWindows is not None
            counts["knownPrice"] += any(p.amountIdr is not None for p in place.prices)
            counts["checkedIdentity"] += place.identityEvidence.status == "checked"
            counts["checkedLocalBusiness"] += (
                place.isLocalBusiness is True
                and place.localBusinessEvidence.status == "checked"
            )
        rows.append(
            {
                "area": name,
                "destinationId": destination_id,
                "collectedAt": area.get("collectedAt"),
                "counts": counts,
                "minimumCandidateMix": counts["attraction"] > 0
                and counts["food"] > 0
                and counts["lodging"] > 0,
            }
        )
    return {
        "source": snapshot.get("source"),
        "updatedAt": snapshot.get("updatedAt"),
        "areas": rows,
        "errors": errors,
    }


def main():
    result = audit(json.loads(TARGET.read_text(encoding="utf-8")))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 1 if result["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
