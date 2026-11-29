"""Preserve per-area collection dates when extending a national snapshot."""


def upsert_destination(snapshot, destination, collected_at):
    legacy_updated_at = snapshot.pop("collectedAt", None)
    if legacy_updated_at:
        snapshot.setdefault("updatedAt", legacy_updated_at)
    destinations = snapshot.setdefault("destinations", [])
    for item in destinations:
        item.setdefault("collectedAt", None)
    snapshot["destinations"] = [
        item
        for item in destinations
        if item["name"].casefold() != destination["name"].casefold()
    ]
    snapshot["destinations"].append({**destination, "collectedAt": collected_at})
    snapshot["updatedAt"] = collected_at
    return snapshot
