from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.api.visit_progress import ProgressBody, calculate_progress
from app.config import Settings
from app.main import create_app
from test_planner import Repo, request


def _trip():
    wrapped = create_app(Settings(_env_file=None, place_source="local"))
    wrapped.app.state.places = Repo()
    client = TestClient(wrapped, raise_server_exceptions=False)
    result = client.post(
        "/api/v1/itineraries/plan",
        json={"request": request().model_dump(mode="json")},
    )
    assert result.status_code == 200
    trip = result.json()["itinerary"]
    assert trip and trip["days"][0]["stops"]
    return client, trip


def test_nearby_requires_fresh_accurate_location_and_explicit_visit():
    _, trip = _trip()
    stop = trip["days"][0]["stops"][0]
    place = next(place for place in trip["places"] if place["id"] == stop["placeId"])
    now = datetime(2026, 12, 1, 4, 0, tzinfo=timezone.utc)
    body = {
        "itinerary": trip,
        "position": {
            "coordinates": place["coordinates"],
            "accuracyMeters": 20.0,
            "capturedAt": now.isoformat(),
        },
    }
    nearby = calculate_progress(ProgressBody.model_validate(body), now)
    assert nearby.locationFresh
    assert nearby.stops[0].status == "nearby"
    assert nearby.stops[0].distanceMeters == 0
    assert nearby.visitedCount == 0

    body["visitedStopIds"] = [stop["id"]]
    confirmed = calculate_progress(ProgressBody.model_validate(body), now)
    assert confirmed.stops[0].status == "visited"
    assert confirmed.visitedCount == 1
    assert confirmed.remainingCount == len(confirmed.stops) - 1

    body["visitedStopIds"] = []
    body["position"]["capturedAt"] = (now - timedelta(minutes=3)).isoformat()
    stale = calculate_progress(ProgressBody.model_validate(body), now)
    assert not stale.locationFresh
    assert stale.stops[0].status == "not_visited"
    assert stale.stops[0].distanceMeters is None

    body["position"]["capturedAt"] = now.isoformat()
    body["position"]["accuracyMeters"] = 150.0
    inaccurate = calculate_progress(ProgressBody.model_validate(body), now)
    assert not inaccurate.locationFresh
    assert inaccurate.stops[0].status == "not_visited"


def test_progress_api_rejects_unknown_or_duplicate_visited_stops():
    client, trip = _trip()
    stop_id = trip["days"][0]["stops"][0]["id"]
    for visited in (["foreign-stop"], [stop_id, stop_id]):
        response = client.post(
            "/api/v1/itineraries/progress",
            json={"itinerary": trip, "visitedStopIds": visited},
        )
        assert response.status_code == 422
    response = client.post("/api/v1/itineraries/progress", json={"itinerary": trip})
    assert response.status_code == 200
    result = response.json()
    assert result["remainingCount"] == len(result["stops"])
    assert not result["locationFresh"]
