"""Bounded OpenRouteService driving-matrix integration with deterministic fallback."""

from collections import OrderedDict
from datetime import datetime, timedelta, timezone
import json
import math
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ORS_MATRIX_URL = "https://api.heigit.org/openrouteservice/v2/matrix/driving-car"
ORS_SOURCE_REF = "https://openrouteservice.org/"
_TZ = timezone(timedelta(hours=7))
_MAX_CACHE_ENTRIES = 4096
_MAX_MATRIX_COORDS = 25

_PAIR_CACHE: OrderedDict[
    tuple[tuple[float, float], tuple[float, float]], tuple[int, int, datetime]
] = OrderedDict()


def coord_point_key(coord):
    return (round(float(coord.lat), 5), round(float(coord.lng), 5))


def coord_pair_key(a, b):
    return (coord_point_key(a), coord_point_key(b))


def get_cached_leg(a, b):
    key = coord_pair_key(a, b)
    entry = _PAIR_CACHE.get(key)
    if entry is not None:
        _PAIR_CACHE.move_to_end(key)
    return entry


def _store_pair(key, value):
    _PAIR_CACHE[key] = value
    _PAIR_CACHE.move_to_end(key)
    while len(_PAIR_CACHE) > _MAX_CACHE_ENTRIES:
        _PAIR_CACHE.popitem(last=False)


def clear_road_cache():
    _PAIR_CACHE.clear()


def _default_post(url, headers, payload, timeout=6):
    req = Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read(1_000_000).decode("utf-8"))


def fetch_road_matrix(coords, api_key, *, http_post=None, timeout=6):
    """Fetch bounded N x N road distances/durations and return pair lookup."""
    unique = []
    seen = set()
    for coord in coords:
        if coord is None:
            continue
        pt = coord_point_key(coord)
        if pt not in seen:
            seen.add(pt)
            unique.append((pt, coord))
        if len(unique) >= _MAX_MATRIX_COORDS:
            break

    result = {}
    if len(unique) < 2:
        return result

    missing_pair = False
    for pt_a, _ in unique:
        for pt_b, _ in unique:
            cached = _PAIR_CACHE.get((pt_a, pt_b))
            if cached is not None:
                _PAIR_CACHE.move_to_end((pt_a, pt_b))
                result[(pt_a, pt_b)] = cached
            elif pt_a != pt_b:
                missing_pair = True

    if not missing_pair or not api_key:
        return result

    if http_post is None and os.getenv("PYTEST_CURRENT_TEST"):
        return result

    sender = http_post or _default_post
    payload = {
        "locations": [[float(c.lng), float(c.lat)] for _, c in unique],
        "metrics": ["distance", "duration"],
    }
    headers = {
        "Authorization": api_key,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "TRIPIN-Planner/0.2",
    }
    try:
        body = sender(ORS_MATRIX_URL, headers, payload, timeout=timeout)
    except (HTTPError, URLError, TimeoutError, ValueError, TypeError, OSError):
        return result

    distances = body.get("distances") if isinstance(body, dict) else None
    durations = body.get("durations") if isinstance(body, dict) else None
    if not isinstance(distances, list) or not isinstance(durations, list):
        return result

    checked_at = datetime.now(_TZ).replace(microsecond=0)
    n = len(unique)
    for i in range(min(n, len(distances), len(durations))):
        d_row = distances[i]
        t_row = durations[i]
        if not isinstance(d_row, list) or not isinstance(t_row, list):
            continue
        for j in range(min(n, len(d_row), len(t_row))):
            raw_dist = d_row[j]
            raw_dur = t_row[j]
            if raw_dist is None or raw_dur is None:
                continue
            try:
                meters = max(0, round(float(raw_dist)))
                dur_sec = max(0.0, float(raw_dur))
            except (TypeError, ValueError):
                continue
            dur_min = 0 if meters == 0 else max(1, math.ceil(dur_sec / 60.0))
            key = (unique[i][0], unique[j][0])
            entry = (meters, dur_min, checked_at)
            _store_pair(key, entry)
            result[key] = entry
    return result


def build_request_road_matrix(
    req, places_by_id, candidate_places, api_key="", *, http_post=None
):
    """Collect bounded anchors + top candidate coordinates for one ORS matrix request."""
    if not api_key:
        return {}
    coords = [req.arrivalAnchor, req.departureAnchor]
    if req.lodging and req.lodging.placeId in places_by_id:
        coords.append(places_by_id[req.lodging.placeId].coordinates)
    for pid in req.mustVisitPlaceIds:
        if pid in places_by_id:
            coords.append(places_by_id[pid].coordinates)
    for place in candidate_places:
        coords.append(place.coordinates)
        if len(coords) >= _MAX_MATRIX_COORDS * 2:
            break
    return fetch_road_matrix(coords, api_key, http_post=http_post)
