import json
from copy import deepcopy
from datetime import date, timedelta
from pathlib import Path

from app.domain.planner import generate, validate_schedule
from app.models import Place, TravelRequest
from app.repositories.national_places import NationalPlaceRepository
from app.repositories.places import LocalPlaceRepository
from scripts.audit_national_snapshot import audit
from scripts.check_catalog_quality import quality_errors
from scripts.import_national_snapshot import clean_places, is_noise_place


ROOT = Path(__file__).resolve().parents[2]
SNAPSHOT_PATH = ROOT / "backend/app/data/national-osm-snapshot.json"


def _sample_place(
    place_id,
    name,
    kind="attraction",
    categories=None,
    lat=-0.9550,
    lng=100.3558,
    address=None,
):
    return Place.model_validate(
        {
            "id": place_id,
            "name": name,
            "destinationId": "osm--92476_10036326",
            "coordinates": {"lat": lat, "lng": lng},
            "address": address,
            "categories": categories or [kind],
            "kind": kind,
            "visitDurationMin": 1 if kind == "lodging" else 60,
            "durationEvidence": {
                "sourceType": "provider",
                "sourceRef": "Planning estimate",
                "checkedAt": None,
                "status": "estimated",
            },
            "openingWindows": None,
            "dateExceptions": [],
            "prices": [
                {
                    "amountIdr": None,
                    "basis": "room_night" if kind == "lodging" else "person",
                    "evidence": {
                        "sourceType": "provider",
                        "sourceRef": None,
                        "checkedAt": None,
                        "status": "unverified",
                    },
                }
            ],
            "openingEvidence": {
                "sourceType": "provider",
                "sourceRef": None,
                "checkedAt": None,
                "status": "unverified",
            },
            "locationEvidence": {
                "sourceType": "provider",
                "sourceRef": "https://www.openstreetmap.org/node/1",
                "checkedAt": None,
                "status": "estimated",
            },
            "identityEvidence": {
                "sourceType": "provider",
                "sourceRef": "https://www.openstreetmap.org/node/1",
                "checkedAt": None,
                "status": "estimated",
            },
            "isLocalBusiness": None,
            "localBusinessEvidence": {
                "sourceType": "provider",
                "sourceRef": None,
                "checkedAt": None,
                "status": "unverified",
            },
            "googlePlaceId": None,
        }
    )


def test_noise_filter_and_deduplication_clean_osm_junk():
    raw = [
        _sample_place(
            "osm-node-1", "Entrance", "attraction", ["culture", "attraction"]
        ),
        _sample_place(
            "osm-node-2",
            "View Towards The River",
            "attraction",
            ["nature", "attraction"],
        ),
        _sample_place("osm-node-3", "Papan Nama Padang", "attraction", ["attraction"]),
        _sample_place("osm-node-4", "unp", "lodging", ["lodging"]),
        _sample_place("osm-way-5", "Kontrakan Fitri", "lodging", ["lodging"]),
        _sample_place("osm-node-6", "Warung", "food", ["food"]),
        _sample_place("osm-node-7", "Mamalia", "attraction", ["attraction"]),
        _sample_place(
            "osm-node-8",
            "Museum Adityawarman",
            "attraction",
            ["culture", "attraction"],
            address=None,
        ),
        _sample_place(
            "osm-way-9",
            "Museum Adityawarman",
            "attraction",
            ["culture", "attraction"],
            address="Jl. Diponegoro No. 10, Padang",
        ),
        _sample_place(
            "osm-node-10",
            "Jembatan Siti Burbaya",
            "attraction",
            ["attraction"],
            lat=-0.9652,
            lng=100.3589,
        ),
        _sample_place(
            "osm-node-11",
            "Jembatan Siti Burbaya",
            "attraction",
            ["nature", "attraction"],
            lat=-0.96518,
            lng=100.35893,
        ),
        _sample_place(
            "osm-way-12",
            "Rumah Akar",
            "attraction",
            ["culture", "attraction"],
            lat=-0.9550,
            lng=100.3558,
        ),
        _sample_place(
            "osm-node-13",
            "Rumah Akar Kota Lama Semarang",
            "attraction",
            ["attraction"],
            lat=-0.9551,
            lng=100.3559,
        ),
    ]
    for item in raw[:7]:
        flagged, reason = is_noise_place(item)
        assert flagged and reason is not None

    cleaned, info = clean_places(deepcopy(raw))
    names = {p.name for p in cleaned}
    assert info["removedNoiseCount"] == 7
    assert info["removedDuplicateCount"] == 3
    assert "Museum Adityawarman" in names
    assert "Jembatan Siti Nurbaya" in names
    assert "Rumah Akar Kota Lama Semarang" in names
    assert "Rumah Akar" not in names
    adityawarman = next(p for p in cleaned if p.name == "Museum Adityawarman")
    assert adityawarman.id == "osm-way-9"


def test_national_snapshot_passes_audit_and_five_day_smoke_plan():
    snapshot = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))
    report = audit(snapshot, smoke_days=5)
    assert report["errors"] == []
    assert report["auditTotals"]["totalAreas"] == 15
    for area in report["areas"]:
        assert area["minimumCandidateMix"] is True
        assert area["categorySufficiency"] is True
        if area["priorityCity"]:
            assert area["priorityCuratedReady"] is True
            assert area["counts"]["curatedTopReady"] >= 20
        assert area["smokePlan"]["ok"] is True
        assert len(area["smokePlan"]["stopsPerDay"]) == 5
        assert all(stops >= 1 for stops in area["smokePlan"]["stopsPerDay"])


def test_priority_city_proposals_pass_catalog_quality_gate():
    proposals_dir = ROOT / "backend/app/data/proposals"
    for city in ("padang", "bali", "bandung", "surabaya", "medan"):
        path = proposals_dir / f"{city}-de13.json"
        assert path.exists(), f"Missing proposal dataset: {path}"
        raw = json.loads(path.read_text(encoding="utf-8"))
        assert len(raw["places"]) >= 20
        assert quality_errors(raw) == []
        for entry in raw["places"]:
            assert entry["address"] and entry["address"].strip()
            assert entry["openingWindows"] is not None
            assert entry["openingEvidence"]["status"] == "checked"
            assert str(entry["openingEvidence"]["sourceRef"]).startswith("https://")


def _build_five_day_request(
    destination_id, destination_name, hotel, start_day, interests
):
    anchor = hotel.coordinates.model_dump()
    return TravelRequest.model_validate(
        {
            "schemaVersion": 1,
            "destinationId": destination_id,
            "destinationName": destination_name,
            "startDate": start_day.isoformat(),
            "days": 5,
            "timezone": "Asia/Jakarta",
            "travelers": {"adults": 2},
            "transportMode": "driving",
            "budget": {
                "totalIdr": 50_000_000,
                "originalBasis": "group",
                "reserveIdr": 0,
            },
            "dayWindows": [
                {
                    "date": (start_day + timedelta(days=i)).isoformat(),
                    "start": "08:00",
                    "end": "20:00",
                }
                for i in range(5)
            ],
            "arrivalAnchor": anchor,
            "departureAnchor": anchor,
            "lodging": {
                "placeId": hotel.id,
                "rooms": 1,
                "nights": 4,
                "checkInAt": None,
            },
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


def test_five_day_plan_skips_closed_destinations_on_closed_dates():
    repo = NationalPlaceRepository(LocalPlaceRepository(), use_seed=True)

    padang_places = repo.list_places("osm--92476_10036326")
    padang_hotel = next(p for p in padang_places if p.kind == "lodging")
    padang_req = _build_five_day_request(
        "osm--92476_10036326",
        "Padang",
        padang_hotel,
        date(2026, 12, 14),  # Monday: Museum Adityawarman is closed
        ["culture", "nature", "food"],
    )
    padang_itinerary, padang_conflicts = generate(padang_req, repo)
    assert padang_itinerary is not None and not padang_conflicts
    assert validate_schedule(padang_itinerary, repo) == []
    monday_ids = {s.placeId for s in padang_itinerary.days[0].stops}
    assert "osm-way-1144612201" not in monday_ids

    bandung_places = repo.list_places("osm--692185_10760708")
    bandung_hotel = next(p for p in bandung_places if p.kind == "lodging")
    bandung_req = _build_five_day_request(
        "osm--692185_10760708",
        "Bandung",
        bandung_hotel,
        date(2026, 12, 23),  # Includes 2026-12-25 holiday closure date
        ["culture", "nature", "food"],
    )
    bandung_itinerary, bandung_conflicts = generate(bandung_req, repo)
    assert bandung_itinerary is not None and not bandung_conflicts
    assert validate_schedule(bandung_itinerary, repo) == []

    by_id = {p.id: p for p in bandung_places}
    holiday_day = next(d for d in bandung_itinerary.days if d.date == "2026-12-25")
    assert len(holiday_day.stops) >= 1
    for stop in holiday_day.stops:
        place = by_id[stop.placeId]
        closed_on_holiday = any(
            exc.date == "2026-12-25" and exc.closed for exc in place.dateExceptions
        )
        assert not closed_on_holiday, f"{place.id} scheduled while closed on 2026-12-25"
