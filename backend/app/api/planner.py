from functools import lru_cache
import json
from pathlib import Path
from typing import Literal
import zlib
from fastapi import APIRouter, Request, Query, HTTPException
from pydantic import Field
from app.models.contracts import (
    Contract,
    TravelRequest,
    Itinerary,
    ReplanRequest,
    ReplanResult,
    Place,
    PeriodPreference,
    Coordinates,
    Id,
    Text,
)
from app.domain.parser import parse_brief
from app.domain.planner import generate, replan, scope

router = APIRouter()


class ParseBody(Contract):
    text: str = Field(min_length=1, max_length=4000)
    locale: Literal["id-ID"] = "id-ID"


class ParseDraft(Contract):
    destinationId: Literal["yogyakarta"] | None = None
    destinationName: str | None = None
    unsupportedDestination: bool = False
    days: int | None = Field(default=None, ge=1, le=14)
    adults: int | None = Field(default=None, ge=1, le=20)
    companionId: Literal["solo", "couple", "family", "friends", "group"] | None = None
    budgetBasis: Literal["person", "group"] | None = None
    budgetAmountIdr: int | None = Field(default=None, gt=0)
    transportMode: Literal["driving"] | None = None
    startDate: str | None = None
    endDate: str | None = None
    interests: list[str]
    objective: Literal["balanced", "budget", "travel_time", "explore"] | None = None
    periodPreferences: list[PeriodPreference]


class ParseResponse(Contract):
    draft: ParseDraft
    missingFields: list[str]
    ambiguities: list[str]
    parserSource: Literal[
        "deterministic-id-v2", "deterministic-id-v3", "deterministic-id-v3+nlu"
    ]


class PlanBody(Contract):
    request: TravelRequest


class PlanResponse(Contract):
    itinerary: Itinerary | None
    conflicts: list[str]
    searchOutcome: Literal["plan_found", "no_plan_found"]


class PlacesResponse(Contract):
    places: list[Place]
    datasetVersion: str
    warnings: list[str]


class DiscoveryPlacesResponse(Contract):
    places: list[Place]
    cityNames: dict[str, str]
    allCities: list[str] = Field(default_factory=list)
    imageUrls: dict[str, str] = Field(default_factory=dict)
    datasetVersion: str


@lru_cache(maxsize=1)
def _load_discovery_images():
    path = Path(__file__).resolve().parents[1] / "data" / "discovery-images.json"
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        return {}


def _pick_image(entry, place_id):
    if isinstance(entry, list):
        if not entry:
            return None
        return entry[zlib.crc32(place_id.encode("utf-8")) % len(entry)]
    return entry or None


_TOPIC_RULES = (
    ("coffee", ("kopi", "coffee", "cafe", "kafe", "espresso", "roastery")),
    ("noodles", ("bakmi", "mie ", "mie-", "ramen", "bakso", "soto")),
    ("seafood", ("seafood", "ikan bakar", "kepiting", "udang", "pempek")),
    ("mosque", ("masjid", "mushola", "mosque")),
    ("church", ("gereja", "katedral", "church")),
    ("pura", ("pura ", "pura-")),
    ("candi", ("candi ", "candi-")),
    ("museum", ("museum", "galeri")),
    ("waterfall", ("air terjun", "curug", "coban", "grojogan", "waterfall")),
    ("mountain", ("gunung", "kawah", "bukit", "puncak", "merapi", "bromo")),
    ("lake", ("danau", "telaga", "situ ", "waduk", "ranau")),
    ("market", ("pasar ", "pasarnya")),
    ("mall", ("mall", "mal ", "plaza", "square", "town square")),
    ("palace", ("keraton", "kraton", "istana", "puri ")),
    ("park", ("taman ", "kebun raya", "alun-alun", "alun alun")),
)


def _match_topic_image(place, by_topic):
    if not by_topic:
        return None
    low = f"{place.name} {' '.join(place.categories)}".casefold()
    for topic, keywords in _TOPIC_RULES:
        if topic in by_topic and any(kw in low for kw in keywords):
            picked = _pick_image(by_topic[topic], place.id)
            if picked:
                return picked
    return None


def _resolve_place_image(place, images_idx):
    by_place = images_idx.get("byPlaceId") or {}
    if place.id in by_place:
        return by_place[place.id]
    topic_img = _match_topic_image(place, images_idx.get("byTopic"))
    if topic_img:
        return topic_img
    by_city_cat = images_idx.get("byCityCategory") or {}
    by_cat = images_idx.get("byCategory") or {}
    by_city = images_idx.get("byCity") or {}
    if place.kind == "lodging":
        cats = ["lodging"]
    else:
        cats = list(place.categories)
        if place.kind not in cats:
            cats.append(place.kind)
    for cat in cats:
        key = f"{place.destinationId}:{cat}"
        if key in by_city_cat:
            picked = _pick_image(by_city_cat[key], place.id)
            if picked:
                return picked
    for cat in cats:
        if cat in by_cat:
            picked = _pick_image(by_cat[cat], place.id)
            if picked:
                return picked
    return _pick_image(by_city.get(place.destinationId), place.id)


class DestinationLookupResponse(Contract):
    destinationId: Id
    name: Text
    center: Coordinates
    places: list[Place]
    imageUrls: dict[str, str] = Field(default_factory=dict)
    datasetVersion: str


@router.get("/destinations/lookup", response_model=DestinationLookupResponse)
def lookup_destination(request: Request, q: str = Query(min_length=2, max_length=100)):
    repo = request.app.state.places
    result = repo.lookup(q)
    images_idx = _load_discovery_images()
    image_urls = {}
    for place in result.get("places") or []:
        url = _resolve_place_image(place, images_idx)
        if url:
            image_urls[place.id] = url
    return {
        **result,
        "imageUrls": image_urls,
        "datasetVersion": repo.version_for(result["destinationId"]),
    }


@router.get("/destinations/{destination_id}/lodgings", response_model=PlacesResponse)
def search_destination_lodgings(
    destination_id: str,
    request: Request,
    q: str = Query(min_length=3, max_length=80),
    area: str = Query("", max_length=100),
):
    repo = request.app.state.places
    data = repo.search_lodging(destination_id, q, area)
    return PlacesResponse(
        places=data,
        datasetVersion=repo.version_for(destination_id),
        warnings=[
            "Hotel dari OpenStreetMap; lokasi dan ketersediaan perlu dikonfirmasi."
        ],
    )


@router.get("/discovery/places", response_model=DiscoveryPlacesResponse)
def discovery_places(request: Request):
    repo = request.app.state.places
    if hasattr(repo, "list_discovery_catalog"):
        places_list, city_names = repo.list_discovery_catalog()
    else:
        places_list = repo.list_places("yogyakarta")
        city_names = {"yogyakarta": "Yogyakarta"}
    images_idx = _load_discovery_images()
    image_urls = {}
    for place in places_list:
        url = _resolve_place_image(place, images_idx)
        if url:
            image_urls[place.id] = url
    all_cities = sorted(
        {
            *city_names.values(),
            *(
                div["name"]
                for div in getattr(repo, "_divisions_by_name", {}).values()
                if isinstance(div, dict) and div.get("name")
            ),
        }
    )
    return DiscoveryPlacesResponse(
        places=places_list,
        cityNames=city_names,
        allCities=all_cities,
        imageUrls=image_urls,
        datasetVersion="national-discovery-v1",
    )


@router.get("/places", response_model=PlacesResponse)
def places(
    request: Request,
    destinationId: str = Query(
        "yogyakarta", max_length=100, pattern=r"^(?:yogyakarta|osm--?\d+_-?\d+)$"
    ),
    q: str = Query("", max_length=100),
    kind: Literal["attraction", "food", "local_business", "lodging"] | None = None,
    routable: bool = False,
):
    repo = request.app.state.places
    data = repo.list_places(destinationId, q, kind)
    if routable:
        data = [p for p in data if scope(p.coordinates, destinationId)]
    return PlacesResponse(
        places=data,
        datasetVersion=repo.version_for(destinationId)
        if hasattr(repo, "version_for")
        else repo.version,
        warnings=[
            "Data OpenStreetMap berdasarkan pencarian pengguna; harga dan jam buka yang tidak diketahui tetap unknown."
            if destinationId != "yogyakarta"
            else "Pilot Yogyakarta. Metadata belum lengkap tetap unknown; sumber bukan jaminan kondisi saat ini."
        ],
    )


@router.get("/places/{place_id}", response_model=Place)
def place(place_id: str, request: Request):
    p = request.app.state.places.get_place(place_id)
    if p is None:
        raise HTTPException(404, "Tempat tidak ditemukan")
    return p


@router.post(
    "/requests/parse", response_model=ParseResponse, response_model_exclude_none=True
)
def parse(body: ParseBody, request: Request):
    settings = getattr(request.app.state, "settings", None)
    return parse_brief(
        body.text,
        groq_api_key=getattr(settings, "groq_api_key", "") if settings else "",
        gemini_api_key=getattr(settings, "gemini_api_key", "") if settings else "",
    )


@router.post("/itineraries/plan", response_model=PlanResponse)
def plan(body: PlanBody, request: Request):
    repo = request.app.state.places
    if body.request.lodging and hasattr(repo, "ensure_lodging"):
        repo.ensure_lodging(body.request.destinationId, body.request.lodging.placeId)
    repo = repo.snapshot() if hasattr(repo, "snapshot") else repo
    settings = getattr(request.app.state, "settings", None)
    ors_key = getattr(settings, "ors_api_key", "") if settings else ""
    itinerary, errors = generate(body.request, repo, ors_api_key=ors_key)
    return PlanResponse(
        itinerary=itinerary,
        conflicts=errors,
        searchOutcome="plan_found" if itinerary else "no_plan_found",
    )


@router.post("/itineraries/replan", response_model=ReplanResult)
def repair(body: ReplanRequest, request: Request):
    repo = request.app.state.places
    if body.itinerary.request.lodging and hasattr(repo, "ensure_lodging"):
        repo.ensure_lodging(
            body.itinerary.request.destinationId,
            body.itinerary.request.lodging.placeId,
        )
    repo = repo.snapshot() if hasattr(repo, "snapshot") else repo
    settings = getattr(request.app.state, "settings", None)
    ors_key = getattr(settings, "ors_api_key", "") if settings else ""
    return replan(body, repo, ors_api_key=ors_key)
