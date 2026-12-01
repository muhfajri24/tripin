"""Stateless guest trip progress. Coordinates are used for this request only."""

from datetime import datetime, timezone
from math import asin, cos, radians, sin, sqrt
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import Field, model_validator

from app.models.contracts import Contract, Coordinates, Id, Itinerary, Timestamp

router = APIRouter()


class DevicePosition(Contract):
    coordinates: Coordinates
    accuracyMeters: Annotated[float, Field(strict=True, ge=0, le=1000)]
    capturedAt: Timestamp

    @model_validator(mode="after")
    def timestamp_has_zone(self):
        if self.capturedAt.utcoffset() is None:
            raise ValueError("capturedAt must include timezone")
        return self


class ProgressBody(Contract):
    itinerary: Itinerary
    visitedStopIds: list[Id] = Field(default_factory=list, max_length=196)
    position: DevicePosition | None = None

    @model_validator(mode="after")
    def known_stops_only(self):
        known = {stop.id for day in self.itinerary.days for stop in day.stops}
        if len(self.visitedStopIds) != len(set(self.visitedStopIds)):
            raise ValueError("duplicate visited stop identifiers")
        if not set(self.visitedStopIds) <= known:
            raise ValueError("visitedStopIds must belong to the itinerary")
        return self


class StopProgress(Contract):
    stopId: Id
    placeId: Id
    name: str
    dayIndex: int
    arrivalAt: Timestamp
    status: Literal["visited", "nearby", "not_visited"]
    distanceMeters: int | None


class ProgressResponse(Contract):
    asOf: Timestamp
    locationFresh: bool
    visitedCount: int
    remainingCount: int
    stops: list[StopProgress]


def _distance_meters(a: Coordinates, b: Coordinates) -> int:
    lat1, lat2 = radians(a.lat), radians(b.lat)
    delta_lat = lat2 - lat1
    delta_lng = radians(b.lng - a.lng)
    half = sin(delta_lat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(delta_lng / 2) ** 2
    return round(2 * 6_371_000 * asin(min(1, sqrt(half))))


def calculate_progress(
    body: ProgressBody, now: datetime | None = None
) -> ProgressResponse:
    now = now or datetime.now(timezone.utc)
    position = body.position
    location_fresh = bool(
        position
        and position.accuracyMeters <= 100
        and abs((now - position.capturedAt).total_seconds()) <= 120
    )
    places = {place.id: place for place in body.itinerary.places}
    visited = set(body.visitedStopIds)
    stops = []
    for day in body.itinerary.days:
        for stop in day.stops:
            place = places[stop.placeId]
            distance = (
                _distance_meters(position.coordinates, place.coordinates)
                if location_fresh and place.coordinates is not None
                else None
            )
            status = (
                "visited"
                if stop.id in visited or stop.status == "completed"
                else "nearby"
                if distance is not None and distance <= 150
                else "not_visited"
            )
            stops.append(
                StopProgress(
                    stopId=stop.id,
                    placeId=stop.placeId,
                    name=place.name,
                    dayIndex=stop.dayIndex,
                    arrivalAt=stop.arrivalAt,
                    status=status,
                    distanceMeters=distance,
                )
            )
    visited_count = sum(stop.status == "visited" for stop in stops)
    return ProgressResponse(
        asOf=now,
        locationFresh=location_fresh,
        visitedCount=visited_count,
        remainingCount=len(stops) - visited_count,
        stops=stops,
    )


@router.post("/itineraries/progress", response_model=ProgressResponse)
def trip_progress(body: ProgressBody):
    return calculate_progress(body)
