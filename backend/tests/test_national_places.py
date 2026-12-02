import json
from pathlib import Path
from urllib.parse import parse_qs

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.repositories import national_places
from app.repositories.places import LocalPlaceRepository
from app.repositories.supabase_places import PlaceSourceError


ROOT = Path(__file__).resolve().parents[2]


def test_remote_national_seed_requires_exact_supabase_parity():
    from app.models import Place

    snapshot = json.loads(
        (ROOT / "backend/app/data/national-osm-snapshot.json").read_text(
            encoding="utf-8"
        )
    )
    entry = snapshot["destinations"][0]
    source = LocalPlaceRepository()
    source.version = national_places.national_snapshot_version(snapshot["destinations"])
    expected = [Place.model_validate(p) for p in entry["places"]]
    source.list_places = lambda destination_id, query="", kind=None: (
        [p.model_copy(deep=True) for p in expected]
        if destination_id == entry["destinationId"]
        else []
    )
    source.get_place = lambda place_id: next(
        (p.model_copy(deep=True) for p in expected if p.id == place_id), None
    )
    repo = national_places.NationalPlaceRepository(source, remote_seed=True)
    assert repo.version_for("yogyakarta") == LocalPlaceRepository().version
    assert len(repo.lookup(entry["name"])["places"]) == len(expected)
    assert repo.get_place(expected[0].id).id == expected[0].id
    expected[0].name = "Changed in remote catalog"
    with pytest.raises(PlaceSourceError, match="differs"):
        repo.list_places(entry["destinationId"])
    source.version = "wrong-national-version"
    with pytest.raises(ValueError, match="national dataset version"):
        national_places.NationalPlaceRepository(source, remote_seed=True)


def test_osm_explicit_free_admission_and_hours_keep_source_evidence():
    element = {
        "type": "node",
        "id": 123,
        "lat": -8.7,
        "lon": 115.2,
        "tags": {
            "name": "Pantai Contoh",
            "natural": "beach",
            "fee": "no",
            "opening_hours": "Mo-Su 06:00-18:00",
        },
    }
    place = national_places._convert(element, "osm--870000_11520000")
    assert place.categories == ["beach", "nature"]
    assert place.prices[0].amountIdr == 0
    assert place.prices[0].evidence.status == "estimated"
    assert len(place.openingWindows) == 7
    assert place.openingEvidence.sourceRef.endswith("/node/123")
    element["tags"]["fee"] = "yes"
    assert (
        national_places._convert(element, "osm--870000_11520000").prices[0].amountIdr
        is None
    )


def test_indonesian_lookup_catalog_and_plan(monkeypatch):
    calls = []

    def source(url, data=None, timeout=12):
        calls.append(url)
        if "nominatim" in url:
            return [
                {
                    "lat": "-6.91750",
                    "lon": "107.61910",
                    "name": "Bandung",
                    "category": "boundary",
                    "type": "administrative",
                    "address": {"country_code": "id"},
                }
            ]
        return {
            "elements": [
                {
                    "type": "node",
                    "id": i,
                    "lat": -6.9175 + i * 0.001,
                    "lon": 107.6191 + i * 0.001,
                    "tags": {"name": f"Museum {i}", "tourism": "museum"},
                }
                for i in range(1, 6)
            ]
            + [
                {
                    "type": "node",
                    "id": 90,
                    "lat": -6.9170,
                    "lon": 107.6195,
                    "tags": {"name": "Hotel Bandung", "tourism": "hotel"},
                }
            ]
        }

    monkeypatch.setattr(national_places, "_json_request", source)
    wrapped = create_app(Settings(_env_file=None))
    wrapped.app.state.places = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    client = TestClient(wrapped)
    lookup = client.get("/api/v1/destinations/lookup", params={"q": "Bandung"})
    assert lookup.status_code == 200, lookup.text
    found = lookup.json()
    assert found["destinationId"] == "osm--691750_10761910"
    assert len(found["places"]) == 6
    assert all(p["prices"][0]["amountIdr"] is None for p in found["places"])
    assert all(p["openingWindows"] is None for p in found["places"])
    assert (
        client.get(
            "/api/v1/places", params={"destinationId": found["destinationId"]}
        ).status_code
        == 200
    )
    assert len(calls) == 2  # Geocoder and Overpass are cached for this request.

    request = json.loads(
        (ROOT / "contracts/fixtures/valid/trip-2-day.json").read_text()
    )
    request["destinationId"] = found["destinationId"]
    request["arrivalAnchor"] = found["center"]
    request["departureAnchor"] = found["center"]
    request["lodging"]["placeId"] = "osm-node-90"
    request["costAssumptions"] = {
        "foodPersonIdr": 30000,
        "lodgingRoomNightIdr": 200000,
        "vehicleDayIdr": 50000,
    }
    request["interests"] = ["culture"]
    response = client.post("/api/v1/itineraries/plan", json={"request": request})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["searchOutcome"] == "plan_found", body
    trip = body["itinerary"]
    assert trip["request"]["destinationId"] == found["destinationId"]
    assert all(
        stop["placeId"] != "osm-node-90"
        for day in trip["days"]
        for stop in day["stops"]
    )
    assert any(
        item["category"] == "lodging" and item["totalIdr"] == 200000
        for item in trip["ledger"]
    )


def test_lookup_rejects_non_indonesian_result(monkeypatch):
    monkeypatch.setattr(
        national_places,
        "_json_request",
        lambda *args, **kwargs: [
            {
                "lat": "1",
                "lon": "103",
                "category": "place",
                "type": "city",
                "address": {"country_code": "sg"},
            }
        ],
    )
    wrapped = create_app(Settings(_env_file=None))
    wrapped.app.state.places = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    client = TestClient(wrapped)
    response = client.get("/api/v1/destinations/lookup", params={"q": "Singapore"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "DESTINATION_NOT_FOUND"


def test_lookup_rejects_foreign_city_and_indonesian_shop_name(monkeypatch):
    calls = []

    def source(url, data=None, timeout=12):
        calls.append((url, timeout))
        if "Paris" in url:
            return [
                {
                    "lat": "48.85",
                    "lon": "2.35",
                    "name": "Paris",
                    "category": "boundary",
                    "type": "administrative",
                    "address": {"country_code": "fr"},
                }
            ]
        return [
            {
                "lat": "-6.9",
                "lon": "107.6",
                "name": "Tokyo",
                "category": "shop",
                "type": "watches",
                "address": {"country_code": "id"},
            }
        ]

    monkeypatch.setattr(national_places, "_json_request", source)
    repo = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    for name in ("Paris", "Tokyo"):
        with pytest.raises(national_places.DestinationNotFound):
            repo.lookup(name)
    assert len(calls) == 2
    assert all("countrycodes" not in url and timeout == 5 for url, timeout in calls)


def test_dynamic_lookup_bounds_overpass_requests_and_fails_closed(monkeypatch):
    timeouts = []

    def source(url, data=None, timeout=12):
        if "nominatim" in url:
            return [
                {
                    "lat": "-7.15389",
                    "lon": "112.65611",
                    "name": "Gresik",
                    "category": "boundary",
                    "type": "administrative",
                    "address": {"country_code": "id"},
                }
            ]
        timeouts.append(timeout)
        raise national_places.NationalCatalogError("Overpass unavailable")

    monkeypatch.setattr(national_places, "_json_request", source)
    repo = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    with pytest.raises(national_places.NationalCatalogError):
        repo.lookup("Gresik")
    assert len(timeouts) == len(national_places.OVERPASS)
    assert all(0 < timeout <= national_places.OVERPASS_TIMEOUT for timeout in timeouts)
    with pytest.raises(national_places.NationalCatalogError):
        repo.lookup("Gresik")
    assert len(timeouts) == len(national_places.OVERPASS)


def test_named_hotel_search_extends_catalog_for_planner(monkeypatch):
    def source(url, data=None, timeout=12):
        if "nominatim" in url:
            return [
                {
                    "lat": "-6.9175",
                    "lon": "107.6191",
                    "name": "Bandung",
                    "category": "boundary",
                    "type": "administrative",
                    "address": {"country_code": "id"},
                }
            ]
        if data and (
            "around:30000" in parse_qs(data.decode())["data"][0]
            or "node(99)" in parse_qs(data.decode())["data"][0]
        ):
            return {
                "elements": [
                    {
                        "type": "node",
                        "id": 99,
                        "lat": -6.91,
                        "lon": 107.62,
                        "tags": {"name": "Hotel Baru", "tourism": "hotel"},
                    }
                ]
            }
        return {
            "elements": [
                {
                    "type": "node",
                    "id": 1,
                    "lat": -6.917,
                    "lon": 107.62,
                    "tags": {"name": "Museum Bandung", "tourism": "museum"},
                }
            ]
        }

    monkeypatch.setattr(national_places, "_json_request", source)
    wrapped = create_app(Settings(_env_file=None))
    wrapped.app.state.places = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    client = TestClient(wrapped)
    destination = client.get(
        "/api/v1/destinations/lookup", params={"q": "Bandung"}
    ).json()
    destination_id = destination["destinationId"]
    assert not any(p["kind"] == "lodging" for p in destination["places"])
    response = client.get(
        f"/api/v1/destinations/{destination_id}/lodgings", params={"q": "Hotel Baru"}
    )
    assert response.status_code == 200, response.text
    assert response.json()["places"][0]["name"] == "Hotel Baru"
    catalog = client.get("/api/v1/places", params={"destinationId": destination_id})
    assert any(p["id"] == "osm-node-99" for p in catalog.json()["places"])

    another_worker = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    another_worker.ensure_lodging(destination_id, "osm-node-99")
    assert any(
        p.id == "osm-node-99" for p in another_worker.list_lodging(destination_id)
    )


def test_province_hotel_search_accepts_name_variant_and_recenters(monkeypatch):
    def source(url, data=None, timeout=12):
        if "nominatim" in url:
            if "royal+krakatau+hotel" in url.casefold():
                return [
                    {
                        "osm_type": "way",
                        "osm_id": 374196623,
                        "lat": "-6.0042771",
                        "lon": "106.0446090",
                        "category": "tourism",
                        "type": "hotel",
                        "name": "Royal Krakatau Hotel",
                        "display_name": "Royal Krakatau Hotel, Cilegon, Banten, Indonesia",
                        "address": {
                            "city": "Cilegon",
                            "state": "Banten",
                            "country_code": "id",
                        },
                    }
                ]
            return []
        return {
            "elements": [
                {
                    "type": "node",
                    "id": 1,
                    "lat": -6.44,
                    "lon": 106.14,
                    "tags": {"name": "Museum Banten", "tourism": "museum"},
                }
            ]
        }

    monkeypatch.setattr(national_places, "_json_request", source)
    repo = national_places.NationalPlaceRepository(
        LocalPlaceRepository(), use_seed=False
    )
    destination_id = "osm--644538_10613756"
    matches = repo.search_lodging(destination_id, "the royal krakatau hotel", "Banten")
    assert len(matches) == 1
    assert matches[0].name == "Royal Krakatau Hotel"
    assert matches[0].destinationId != destination_id
    assert matches[0].destinationId.startswith("osm-")
    assert repo.get_place(matches[0].id) is not None
    assert (
        repo.search_lodging(destination_id, "the royal krakatau hotel", "Jawa Barat")
        == []
    )


def test_national_nature_and_history_tags_become_attractions():
    destination_id = "osm--840950_11518890"
    for tags, category in [
        ({"name": "Pantai Contoh", "natural": "beach"}, "beach"),
        ({"name": "Benteng Contoh", "historic": "fort"}, "culture"),
        ({"name": "Taman Contoh", "leisure": "park"}, "nature"),
    ]:
        place = national_places._convert(
            {"type": "node", "id": 199, "lat": -8.4095, "lon": 115.1889, "tags": tags},
            destination_id,
        )
        assert place.kind == "attraction"
        assert category in place.categories


def test_osm_weekly_hours_are_parsed_without_inventing_unknown_rules():
    parse = national_places._opening_windows
    assert len(parse("Mo-Su 08:00-17:00")) == 7
    assert {w["weekday"] for w in parse("Tu-Su 09:00-16:00; Mo off")} == set(
        range(1, 7)
    )
    assert len(parse("24/7")) == 7
    assert parse("Mo-Fr 22:00-02:00") is None
    assert parse("Mo-Fr 09:00-17:00; PH off") is None
    assert parse("") is None


def test_national_convert_hours_staycation_and_indonesian_address():
    destination_id = "osm--691750_10761910"
    base = {"type": "node", "id": 199, "lat": -6.9175, "lon": 107.6191}
    spa = national_places._convert(
        {
            **base,
            "tags": {
                "name": "Spa Contoh",
                "amenity": "spa",
                "opening_hours": "Tu-Su 09:00-16:00; Mo off",
                "addr:street": "Jalan Contoh",
                "addr:village": "Cicendo",
                "addr:district": "Bandung",
                "addr:postcode": "40171",
            },
        },
        destination_id,
    )
    assert spa.kind == "attraction"
    assert spa.categories == ["staycation"]
    assert spa.openingEvidence.status == "estimated"
    assert all(window.weekday != 0 for window in spa.openingWindows)
    assert spa.address == "Jalan Contoh, Cicendo, Bandung, 40171"
    for tag in ({"tourism": "chalet"}, {"tourism": "villa"}, {"tourism": "resort"}):
        hotel = national_places._convert(
            {**base, "tags": {"name": "Menginap", **tag}}, destination_id
        )
        assert hotel.kind == "lodging"
        assert "staycation" in hotel.categories
    bath = national_places._convert(
        {**base, "tags": {"name": "Pemandian", "amenity": "public_bath"}},
        destination_id,
    )
    assert bath.kind == "attraction"
    assert "staycation" in bath.categories


def test_national_convert_craft_fee_charge_and_name_categories():
    destination_id = "osm--691750_10761910"
    base = {"type": "node", "id": 300, "lat": -6.9175, "lon": 107.6191}

    craft = national_places._convert(
        {**base, "tags": {"name": "Galeri Batik", "shop": "craft", "fee": "no"}},
        destination_id,
    )
    assert craft.kind == "attraction"
    assert "craft" in craft.categories
    assert craft.prices[0].amountIdr == 0
    assert craft.prices[0].evidence.status == "estimated"

    charged = national_places._convert(
        {
            **base,
            "id": 301,
            "tags": {
                "name": "Pantai Indah",
                "tourism": "attraction",
                "charge": "IDR 15.000",
            },
        },
        destination_id,
    )
    assert "beach" in charged.categories
    assert charged.prices[0].amountIdr == 15000
    assert charged.prices[0].evidence.status == "estimated"

    foreign = national_places._convert(
        {
            **base,
            "id": 302,
            "tags": {
                "name": "Museum Asing",
                "tourism": "museum",
                "charge": "USD 10",
            },
        },
        destination_id,
    )
    assert foreign.prices[0].amountIdr is None
    assert foreign.prices[0].evidence.status == "unverified"


def test_indonesia_divisions_resolve_cities_without_nominatim(monkeypatch):
    def overpass_only(url, data=None, timeout=12):
        assert "nominatim" not in url
        return {
            "elements": [
                {
                    "type": "node",
                    "id": 777,
                    "lat": 0.918,
                    "lon": 104.46,
                    "tags": {"name": "Pulau Penyengat", "tourism": "attraction"},
                }
            ]
        }

    monkeypatch.setattr(national_places, "_json_request", overpass_only)
    repo = national_places.NationalPlaceRepository(LocalPlaceRepository())
    assert len(repo._divisions_by_name) >= 500
    found = repo.lookup("Tanjungpinang")
    assert found["destinationId"].startswith("osm-")
    assert found["places"][0].name == "Pulau Penyengat"
    bajo = repo.lookup("Labuan Bajo & Komodo")
    assert bajo["name"] == "Labuan Bajo"
    assert len(bajo["places"]) > 0


def test_discovery_catalog_covers_multiple_indonesian_cities():
    repo = national_places.NationalPlaceRepository(LocalPlaceRepository())
    places, city_names = repo.list_discovery_catalog(per_city=12)
    assert "yogyakarta" in city_names
    assert len(city_names) >= 14
    assert len(places) >= 150
    wrapped = create_app(Settings(_env_file=None))
    client = TestClient(wrapped)
    resp = client.get("/api/v1/discovery/places")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["places"]) >= 150
    assert "Padang" in body["cityNames"].values()
    image_urls = body.get("imageUrls") or {}
    assert len(image_urls) == len(body["places"])
    assert all(
        isinstance(image_urls.get(p["id"]), str)
        and image_urls[p["id"]].startswith("https://")
        for p in body["places"]
    )
