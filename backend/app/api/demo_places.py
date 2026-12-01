"""Read-only, separately versioned Jabodetabek discovery sample."""

import json
import re
from datetime import date
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request

from fastapi import APIRouter, HTTPException, Query, Request as ApiRequest
from pydantic import Field, model_validator

from app.models.contracts import Contract
from app.repositories.supabase_places import urlopen

router = APIRouter()
Area = Literal["Jakarta", "Bogor", "Depok", "Tangerang", "Bekasi"]
Kind = Literal["attraction", "food", "lodging", "staycation"]
TasteCategory = Literal[
    "nature", "culture", "food", "staycation", "craft", "beach", "attraction"
]
AdministrativeArea = Literal[
    "Jakarta Pusat",
    "Jakarta Utara",
    "Jakarta Barat",
    "Jakarta Selatan",
    "Jakarta Timur",
    "Kepulauan Seribu",
    "Kota Bogor",
    "Kabupaten Bogor",
    "Kota Depok",
    "Kota Tangerang",
    "Kabupaten Tangerang",
    "Tangerang Selatan",
    "Kota Bekasi",
    "Kabupaten Bekasi",
]
PLACE_COLUMNS = (
    "id,demo_version,metro_area,kind,categories,name,address,source_url,checked_on,"
    "coordinates,opening_hours,ticket_price_idr,administrative_area"
)


def _default_categories(kind: str) -> list[str]:
    if kind == "food":
        return ["food"]
    if kind in {"lodging", "staycation"}:
        return ["staycation"]
    return ["attraction"]


def _format_demo_address(
    address: str, administrative_area: str | None, metro_area: str | None
) -> str:
    normalized = " ".join(address.split())
    normalized = re.sub(r"\bNo\.(\S)", r"No. \1", normalized)
    locality = administrative_area or metro_area
    if locality and locality.casefold() not in normalized.casefold():
        normalized = f"{normalized}, {locality}"
    return normalized


class DemoProvenance(Contract):
    sourceType: Literal["curated"] = "curated"
    sourceRef: str
    checkedAt: date
    status: Literal["checked"] = "checked"


class DemoPlace(Contract):
    id: str
    demo_version: Literal["jabodetabek-demo-v1"]
    metro_area: Area
    administrative_area: AdministrativeArea | None = None
    kind: Kind
    categories: list[TasteCategory] = Field(min_length=1)
    name: str
    address: str
    source_url: str
    checked_on: date
    provenance: DemoProvenance
    coordinates: dict | None
    opening_hours: dict | None
    ticket_price_idr: int | None = Field(default=None, ge=0)

    @model_validator(mode="before")
    @classmethod
    def populate_defaults(cls, value):
        if not isinstance(value, dict):
            return value
        data = dict(value)
        raw_categories = data.get("categories")
        if raw_categories is None:
            data["categories"] = _default_categories(str(data.get("kind", "")))
        elif isinstance(raw_categories, list):
            data["categories"] = list(dict.fromkeys(raw_categories))
        if (
            data.get("provenance") is None
            and "source_url" in data
            and "checked_on" in data
        ):
            data["provenance"] = {
                "sourceType": "curated",
                "sourceRef": data["source_url"],
                "checkedAt": data["checked_on"],
                "status": "checked",
            }
        return data

    @model_validator(mode="after")
    def normalize_address(self):
        self.address = _format_demo_address(
            self.address, self.administrative_area, self.metro_area
        )
        return self


class DemoPlacesResponse(Contract):
    places: list[DemoPlace]
    datasetVersion: Literal["jabodetabek-demo-v1"]
    complete: Literal[False] = False
    limit: int
    offset: int
    hasMore: bool


@router.get("/demo/places", response_model=DemoPlacesResponse)
def list_demo_places(
    request: ApiRequest,
    area: Area | None = None,
    administrative_area: AdministrativeArea | None = Query(
        None, alias="administrativeArea"
    ),
    kind: Kind | None = None,
    category: TasteCategory | None = None,
    q: str = Query("", max_length=100),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0, le=10_000),
):
    settings = request.app.state.settings
    parsed = urlsplit(settings.supabase_url)
    if (
        parsed.scheme != "https"
        or not parsed.netloc
        or parsed.username
        or parsed.password
        or parsed.path.strip("/")
        or parsed.query
        or parsed.fragment
        or not settings.supabase_anon_key
        or settings.supabase_anon_key.startswith("sb_secret_")
    ):
        raise HTTPException(503, "Katalog demo Supabase belum dikonfigurasi")
    term = q.strip()
    if term and not all(char.isalnum() or char in " -'.’" for char in term):
        raise HTTPException(
            422,
            "Pencarian hanya menerima huruf, angka, spasi, titik, apostrof, dan tanda hubung",
        )
    params = {
        "select": PLACE_COLUMNS,
        "demo_version": "eq.jabodetabek-demo-v1",
        "order": "id.asc",
        "limit": str(limit + 1),
        "offset": str(offset),
    }
    if area:
        params["metro_area"] = f"eq.{area}"
    if administrative_area:
        params["administrative_area"] = f"eq.{administrative_area}"
    if kind:
        params["kind"] = f"eq.{kind}"
    if category:
        params["categories"] = f"cs.{{{category}}}"
    if term:
        params["or"] = f"(name.ilike.*{term}*,address.ilike.*{term}*)"
    endpoint = f"{settings.supabase_url.rstrip('/')}/rest/v1/tripin_demo_places?{urlencode(params)}"
    headers = {"apikey": settings.supabase_anon_key, "Accept": "application/json"}
    if settings.supabase_anon_key.count(".") == 2:
        headers["Authorization"] = f"Bearer {settings.supabase_anon_key}"
    try:
        with urlopen(Request(endpoint, headers=headers), timeout=6) as response:
            raw = response.read(200_001)
        if len(raw) > 200_000:
            raise ValueError("response too large")
        rows = json.loads(raw)
        if not isinstance(rows, list) or len(rows) > limit + 1:
            raise ValueError("invalid or truncated catalog")
        places = [DemoPlace.model_validate(row) for row in rows[:limit]]
    except (HTTPError, URLError, OSError, TimeoutError, ValueError) as exc:
        raise HTTPException(503, "Katalog demo Supabase tidak tersedia") from exc
    return DemoPlacesResponse(
        places=places,
        datasetVersion="jabodetabek-demo-v1",
        limit=limit,
        offset=offset,
        hasMore=len(rows) > limit,
    )
