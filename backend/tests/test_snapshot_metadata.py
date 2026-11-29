from scripts.snapshot_metadata import upsert_destination


def test_refreshing_one_city_does_not_freshen_other_cities():
    snapshot = {
        "collectedAt": "2026-11-27T00:00:00+00:00",
        "destinations": [
            {"name": "Bandung", "places": ["old"]},
            {"name": "Semarang", "places": ["unchanged"]},
        ],
    }
    upsert_destination(
        snapshot,
        {"name": "BANDUNG", "places": ["new"]},
        "2026-11-29T00:00:00+00:00",
    )
    assert "collectedAt" not in snapshot
    assert snapshot["updatedAt"] == "2026-11-29T00:00:00+00:00"
    assert snapshot["destinations"] == [
        {
            "name": "Semarang",
            "places": ["unchanged"],
            "collectedAt": None,
        },
        {
            "name": "BANDUNG",
            "places": ["new"],
            "collectedAt": "2026-11-29T00:00:00+00:00",
        },
    ]


def test_unknown_legacy_date_stays_unknown():
    snapshot = {"destinations": [{"name": "Medan"}]}
    upsert_destination(snapshot, {"name": "Bali"}, "2026-11-29T00:00:00+00:00")
    assert snapshot["destinations"][0]["collectedAt"] is None
