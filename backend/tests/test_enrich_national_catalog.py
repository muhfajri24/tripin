from app.models import Place
from scripts.enrich_national_catalog import (
    _deduplicate_and_merge,
    _map_overture_category,
    _same_place,
)


def _sample_place(pid, name, lat, lng, cats, address=None, price=None):
    return Place.model_validate(
        {
            "id": pid,
            "name": name,
            "destinationId": "osm--796660_11263260",
            "coordinates": {"lat": lat, "lng": lng},
            "address": address,
            "categories": cats,
            "kind": "attraction",
            "visitDurationMin": 90,
            "durationEvidence": {
                "sourceType": "curated",
                "sourceRef": "Planning estimate",
                "checkedAt": None,
                "status": "estimated",
            },
            "openingWindows": None,
            "dateExceptions": [],
            "prices": [
                {
                    "amountIdr": price,
                    "basis": "person",
                    "evidence": (
                        {
                            "sourceType": "curated",
                            "sourceRef": "https://www.wikidata.org/wiki/Q123",
                            "checkedAt": None,
                            "status": "estimated",
                        }
                        if price is not None
                        else {
                            "sourceType": "curated",
                            "sourceRef": None,
                            "checkedAt": None,
                            "status": "unverified",
                        }
                    ),
                }
            ],
            "openingEvidence": {
                "sourceType": "curated",
                "sourceRef": None,
                "checkedAt": None,
                "status": "unverified",
            },
            "locationEvidence": {
                "sourceType": "curated",
                "sourceRef": "https://www.openstreetmap.org/node/1",
                "checkedAt": None,
                "status": "estimated",
            },
            "identityEvidence": {
                "sourceType": "curated",
                "sourceRef": "https://www.openstreetmap.org/node/1",
                "checkedAt": None,
                "status": "estimated",
            },
            "isLocalBusiness": None,
            "localBusinessEvidence": {
                "sourceType": "curated",
                "sourceRef": None,
                "checkedAt": None,
                "status": "unverified",
            },
            "googlePlaceId": None,
        }
    )


def test_overture_category_mapping_excludes_non_tourist_and_maps_craft_beach():
    assert _map_overture_category("Bank XYZ", "bank", ["financial_service"]) == (
        None,
        None,
        None,
    )
    assert _map_overture_category(
        "Pantai Kuta", "beach", ["landmarks_and_outdoors"]
    ) == (
        "attraction",
        ["beach", "nature"],
        "person",
    )
    assert _map_overture_category("Kampoeng Batik", "craft_store", ["shopping"]) == (
        "attraction",
        ["craft", "attraction"],
        "person",
    )
    assert _map_overture_category("Ubud Resort & Spa", "resort", ["lodging"]) == (
        "lodging",
        ["lodging", "staycation"],
        "room_night",
    )


def test_deduplicate_merges_nearby_equivalent_places_preserving_facts():
    osm_p = _sample_place(
        "osm-node-1",
        "Museum Brawijaya",
        -7.9666,
        112.6326,
        ["culture"],
        address="Jl. Ijen No. 25A",
        price=None,
    )
    wd_p = _sample_place(
        "wd-Q123",
        "Museum Brawijaya Malang",
        -7.9667,
        112.6327,
        ["attraction", "culture"],
        address=None,
        price=10000,
    )
    other = _sample_place(
        "osm-node-2",
        "Alun-Alun Malang",
        -7.9825,
        112.6308,
        ["nature"],
    )
    assert _same_place(osm_p, wd_p)
    assert not _same_place(osm_p, other)
    merged = _deduplicate_and_merge([osm_p, wd_p, other])
    assert len(merged) == 2
    assert merged[0].address == "Jl. Ijen No. 25A"
    assert merged[0].prices[0].amountIdr == 10000
    assert set(merged[0].categories) == {"culture", "attraction"}
