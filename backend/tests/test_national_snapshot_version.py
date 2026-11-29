from copy import deepcopy

from app.repositories.national_places import snapshot_version


def test_snapshot_version_is_order_independent_but_content_sensitive():
    entry = {
        "name": "Semarang",
        "destinationId": "osm--697000_11042000",
        "center": {"lat": -6.97, "lng": 110.42},
        "places": [
            {"id": "osm-node-2", "name": "Tempat B"},
            {"id": "osm-node-1", "name": "Tempat A"},
        ],
        "collectedAt": None,
    }
    first = snapshot_version(entry)
    reordered = deepcopy(entry)
    reordered["places"].reverse()
    reordered["collectedAt"] = "2026-11-29T00:00:00+00:00"
    assert snapshot_version(reordered) == first
    changed = deepcopy(entry)
    changed["places"][0]["name"] = "Nama baru"
    assert snapshot_version(changed) != first
    changed = deepcopy(entry)
    changed["center"]["lat"] = -6.98
    assert snapshot_version(changed) != first
