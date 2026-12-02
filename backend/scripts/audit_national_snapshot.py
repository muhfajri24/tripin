"""Report structural validity, noise/duplicate checks, and category sufficiency in the bundled OSM extract."""

import argparse
import json
from datetime import date, timedelta
from pathlib import Path

from app.domain.planner import generate, scope, validate_schedule
from app.models import Place, TravelRequest
from app.repositories.national_places import (
    NationalPlaceRepository,
    _destination_center,
)
from app.repositories.places import LocalPlaceRepository
from scripts.import_national_snapshot import is_noise_place, normalize_name

TARGET = Path(__file__).resolve().parents[1] / "app/data/national-osm-snapshot.json"
INLAND_CITIES = {"bandung", "banjarmasin"}
PRIORITY_CITIES = {"padang", "bali", "bandung", "surabaya", "medan"}


def _place_evidence_errors(area_name: str, place: Place) -> list[str]:
    """Validate provenance consistency for populated place attributes."""
    errs = []
    allowed_basis = {"room_night"} if place.kind == "lodging" else {"person", "group"}
    if any(price.basis not in allowed_basis for price in place.prices):
        errs.append(f"{area_name}: {place.id}: unsupported price basis for kind")
    if any(
        price.amountIdr is not None and price.evidence.status == "unverified"
        for price in place.prices
    ):
        errs.append(f"{area_name}: {place.id}: priced entries require provenance")
    if (
        place.openingWindows is not None
        and place.openingEvidence.status == "unverified"
    ):
        errs.append(f"{area_name}: {place.id}: openingWindows requires provenance")
    if place.identityEvidence.status == "unverified":
        errs.append(f"{area_name}: {place.id}: identity requires provenance")
    if (
        place.isLocalBusiness is not None
        and place.localBusinessEvidence.status == "unverified"
    ):
        errs.append(f"{area_name}: {place.id}: isLocalBusiness requires provenance")
    return errs


def _smoke_plan_area(repo, area, places, smoke_days, coastal):
    destination_id = area["destinationId"]
    hotel = next((p for p in places if p.kind == "lodging"), None)
    if smoke_days > 1 and hotel is None:
        return {"days": smoke_days, "planFound": False, "error": "missing lodging"}
    start = date(2026, 12, 12)
    day_windows = [
        {
            "date": (start + timedelta(days=i)).isoformat(),
            "start": "08:00",
            "end": "20:00",
        }
        for i in range(smoke_days)
    ]
    anchor = hotel.coordinates.model_dump() if hotel else area["center"]
    interests = ["staycation", "food", "nature", "culture"]
    if coastal:
        interests.append("beach")
    req = TravelRequest.model_validate(
        {
            "schemaVersion": 1,
            "destinationId": destination_id,
            "destinationName": area["name"],
            "startDate": start.isoformat(),
            "days": smoke_days,
            "timezone": "Asia/Jakarta",
            "travelers": {"adults": 2},
            "transportMode": "driving",
            "budget": {
                "totalIdr": 50_000_000,
                "originalBasis": "group",
                "reserveIdr": 0,
            },
            "dayWindows": day_windows,
            "arrivalAnchor": anchor,
            "departureAnchor": anchor,
            "lodging": (
                {
                    "placeId": hotel.id,
                    "rooms": 1,
                    "nights": smoke_days - 1,
                    "checkInAt": None,
                }
                if smoke_days > 1
                else None
            ),
            "interests": interests,
            "periodPreferences": [],
            "mustVisitPlaceIds": [],
            "excludedPlaceIds": [],
            "objective": "explore",
            "costAssumptions": {
                "foodPersonIdr": 50_000,
                "lodgingRoomNightIdr": 350_000,
                "vehicleDayIdr": 250_000,
            },
            "allowUnverifiedData": True,
        }
    )
    itinerary, conflicts = generate(req, repo)
    if itinerary is None or conflicts:
        return {
            "days": smoke_days,
            "planFound": False,
            "conflicts": conflicts[:3],
        }
    validation_errors = validate_schedule(itinerary, repo)
    stops_per_day = [len(day.stops) for day in itinerary.days]
    return {
        "days": smoke_days,
        "planFound": True,
        "stopsPerDay": stops_per_day,
        "totalStops": sum(stops_per_day),
        "validationErrors": validation_errors,
        "ok": (
            not validation_errors
            and len(itinerary.days) == smoke_days
            and all(count >= 1 for count in stops_per_day)
        ),
    }


def audit(snapshot, smoke_days=0):
    rows = []
    errors = []
    seen_ids = set()
    total_places = 0
    total_removed_noise = 0
    total_removed_duplicates = 0
    total_curated_added = 0
    total_curated_top_ready = 0
    total_checked_prices = 0

    repo = (
        NationalPlaceRepository(LocalPlaceRepository(), use_seed=True)
        if smoke_days > 0
        else None
    )

    for area in snapshot.get("destinations", []):
        name = area.get("name", "")
        destination_id = area.get("destinationId", "")
        coastal = name.casefold() not in INLAND_CITIES
        try:
            _destination_center(destination_id)
        except (ValueError, RuntimeError) as exc:
            errors.append(f"{name}: {exc}")

        counts = {
            "total": 0,
            "attraction": 0,
            "food": 0,
            "lodging": 0,
            "staycation": 0,
            "staycationLodging": 0,
            "nature": 0,
            "culture": 0,
            "beach": 0,
            "coordinates": 0,
            "openingHours": 0,
            "knownPrice": 0,
            "completeAddress": 0,
            "checkedOpeningHours": 0,
            "checkedPrice": 0,
            "curatedTopReady": 0,
            "withDateExceptions": 0,
            "checkedIdentity": 0,
            "checkedLocalBusiness": 0,
        }
        seen_area_names = set()
        valid_places = []

        for raw in area.get("places", []):
            try:
                place = Place.model_validate(raw)
            except ValueError as exc:
                errors.append(f"{name}: invalid place {raw.get('id')}: {exc}")
                continue
            if not place.id.startswith(("osm-", "ovt-", "wd-")):
                errors.append(
                    f"{name}: place ID must start with osm-, ovt-, or wd-: {place.id}"
                )
            if place.id in seen_ids:
                errors.append(f"{name}: duplicate place ID {place.id}")
            seen_ids.add(place.id)

            norm_key = (place.kind, normalize_name(place.name))
            if norm_key in seen_area_names:
                errors.append(
                    f"{name}: duplicate normalized name ({place.kind}): {place.name}"
                )
            seen_area_names.add(norm_key)

            noise, reason = is_noise_place(place)
            if noise:
                errors.append(
                    f"{name}: noise POI remaining ({reason}): {place.id} {place.name}"
                )

            if place.destinationId != destination_id:
                errors.append(f"{name}: mismatched destination for {place.id}")
            if place.coordinates and not scope(place.coordinates, destination_id):
                errors.append(f"{name}: out-of-area coordinates for {place.id}")
            errors.extend(_place_evidence_errors(name, place))

            valid_places.append(place)
            counts["total"] += 1
            counts[place.kind] = counts.get(place.kind, 0) + 1
            if place.kind != "lodging" and "staycation" in place.categories:
                counts["staycation"] += 1
            if place.kind == "lodging" and "staycation" in place.categories:
                counts["staycationLodging"] += 1
            for cat in ("nature", "culture", "beach"):
                if cat in place.categories:
                    counts[cat] += 1
            counts["coordinates"] += place.coordinates is not None
            counts["openingHours"] += place.openingWindows is not None
            counts["knownPrice"] += any(p.amountIdr is not None for p in place.prices)
            has_address = bool(place.address and place.address.strip())
            has_checked_opening = (
                place.openingWindows is not None
                and place.openingEvidence.status == "checked"
            )
            has_checked_price = any(
                p.amountIdr is not None and p.evidence.status == "checked"
                for p in place.prices
            )
            counts["completeAddress"] += has_address
            counts["checkedOpeningHours"] += has_checked_opening
            counts["checkedPrice"] += has_checked_price
            counts["curatedTopReady"] += has_address and has_checked_opening
            counts["withDateExceptions"] += bool(place.dateExceptions)
            counts["checkedIdentity"] += place.identityEvidence.status == "checked"
            counts["checkedLocalBusiness"] += (
                place.isLocalBusiness is True
                and place.localBusinessEvidence.status == "checked"
            )

        sufficiency_checks = {
            "staycation": counts["staycation"] >= 3,
            "food": counts["food"] >= 3,
            "nature": counts["nature"] >= 3,
            "culture": counts["culture"] >= 3,
            "lodging": counts["lodging"] >= 2,
            "beach": True if not coastal else counts["beach"] >= 2,
        }
        category_sufficiency = all(sufficiency_checks.values())
        if not category_sufficiency:
            missing = [k for k, ok in sufficiency_checks.items() if not ok]
            errors.append(
                f"{name}: insufficient candidates for categories: {', '.join(missing)}"
            )

        is_priority = name.casefold() in PRIORITY_CITIES
        priority_curated_ready = counts["curatedTopReady"] >= 20
        if is_priority and not priority_curated_ready:
            errors.append(
                f"{name}: priority city curated POIs with address & checked hours < 20 "
                f"({counts['curatedTopReady']})"
            )

        cleaning_audit = area.get("cleaningAudit") or {}
        total_places += counts["total"]
        total_removed_noise += int(cleaning_audit.get("removedNoiseCount", 0))
        total_removed_duplicates += int(cleaning_audit.get("removedDuplicateCount", 0))
        total_curated_added += int(cleaning_audit.get("curatedAddedCount", 0))
        total_curated_top_ready += counts["curatedTopReady"]
        total_checked_prices += counts["checkedPrice"]

        row = {
            "area": name,
            "destinationId": destination_id,
            "coastal": coastal,
            "priorityCity": is_priority,
            "collectedAt": area.get("collectedAt"),
            "counts": counts,
            "minimumCandidateMix": counts["attraction"] > 0
            and counts["food"] > 0
            and counts["lodging"] > 0,
            "categorySufficiency": category_sufficiency,
            "priorityCuratedReady": priority_curated_ready if is_priority else None,
            "cleaningAudit": cleaning_audit,
        }

        if smoke_days > 0 and repo is not None:
            smoke = _smoke_plan_area(repo, area, valid_places, smoke_days, coastal)
            row["smokePlan"] = smoke
            if not smoke.get("ok"):
                errors.append(f"{name}: {smoke_days}-day smoke plan failed: {smoke}")

        rows.append(row)

    return {
        "source": snapshot.get("source"),
        "updatedAt": snapshot.get("updatedAt"),
        "auditTotals": {
            "totalAreas": len(rows),
            "totalPlaces": total_places,
            "totalRemovedNoise": total_removed_noise,
            "totalRemovedDuplicates": total_removed_duplicates,
            "totalCuratedAdded": total_curated_added,
            "totalCuratedTopReady": total_curated_top_ready,
            "totalCheckedPrices": total_checked_prices,
        },
        "areas": rows,
        "errors": errors,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--smoke-days", type=int, default=0)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)

    result = audit(
        json.loads(TARGET.read_text(encoding="utf-8")), smoke_days=args.smoke_days
    )
    rendered = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    return 1 if result["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
