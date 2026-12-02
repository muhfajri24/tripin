import { api } from "./plannerApi";

const VISITED_KEY = "tripin_visited_stops_v1";
const NEARBY_RADIUS_METERS = 150;
const MAX_ACCURACY_METERS = 100;
const MAX_POSITION_AGE_MS = 120_000;

export function getKnownStopIds(trip) {
  const ids = new Set();
  for (const day of trip?.days || []) {
    for (const stop of day?.stops || []) {
      if (stop?.id) ids.add(stop.id);
    }
  }
  return ids;
}

function readVisitedMap() {
  try {
    const raw = localStorage.getItem(VISITED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeVisitedMap(map) {
  try {
    localStorage.setItem(VISITED_KEY, JSON.stringify(map));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("tripin:visited-stops-changed"));
    }
  } catch {
    // Ignore storage quota issues without breaking active UI
  }
}

export function loadVisitedStopIds(trip) {
  if (!trip?.id) return [];
  const known = getKnownStopIds(trip);
  const map = readVisitedMap();
  const stored = Array.isArray(map[trip.id]) ? map[trip.id] : [];
  const reconciled = [];
  const seen = new Set();
  for (const id of stored) {
    if (typeof id === "string" && known.has(id) && !seen.has(id)) {
      seen.add(id);
      reconciled.push(id);
    }
  }
  if (stored.length !== reconciled.length) {
    if (reconciled.length > 0) {
      map[trip.id] = reconciled;
    } else {
      delete map[trip.id];
    }
    writeVisitedMap(map);
  }
  return reconciled;
}

export function saveVisitedStopIds(trip, stopIds) {
  if (!trip?.id) return [];
  const known = getKnownStopIds(trip);
  const next = [];
  const seen = new Set();
  for (const id of stopIds || []) {
    if (typeof id === "string" && known.has(id) && !seen.has(id)) {
      seen.add(id);
      next.push(id);
    }
  }
  const map = readVisitedMap();
  if (next.length > 0) {
    map[trip.id] = next;
  } else {
    delete map[trip.id];
  }
  writeVisitedMap(map);
  return next;
}

export function haversineMeters(a, b) {
  if (
    !a ||
    !b ||
    !Number.isFinite(a.lat) ||
    !Number.isFinite(a.lng) ||
    !Number.isFinite(b.lat) ||
    !Number.isFinite(b.lng)
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLat = lat2 - lat1;
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h))));
}

export function isFreshPosition(position, nowMs = Date.now()) {
  if (!position?.coordinates) return false;
  if (
    !Number.isFinite(position.accuracyMeters) ||
    position.accuracyMeters < 0 ||
    position.accuracyMeters > MAX_ACCURACY_METERS
  ) {
    return false;
  }
  const capturedMs = Date.parse(position.capturedAt);
  if (!Number.isFinite(capturedMs)) return false;
  return Math.abs(nowMs - capturedMs) <= MAX_POSITION_AGE_MS;
}

export function computeLocalProgress(trip, visitedStopIds = [], position = null, nowMs = Date.now()) {
  const places = new Map((trip?.places || []).map((p) => [p.id, p]));
  const visitedSet = new Set(visitedStopIds || []);
  const locationFresh = isFreshPosition(position, nowMs);
  const stops = [];

  for (const day of trip?.days || []) {
    for (const stop of day?.stops || []) {
      const place = places.get(stop.placeId);
      if (!place) continue;
      const distanceMeters =
        locationFresh && place.coordinates
          ? haversineMeters(position.coordinates, place.coordinates)
          : null;
      const status =
        visitedSet.has(stop.id) || stop.status === "completed"
          ? "visited"
          : distanceMeters !== null && distanceMeters <= NEARBY_RADIUS_METERS
            ? "nearby"
            : "not_visited";
      stops.push({
        stopId: stop.id,
        placeId: stop.placeId,
        name: place.name,
        dayIndex: stop.dayIndex,
        arrivalAt: stop.arrivalAt,
        status,
        distanceMeters,
      });
    }
  }

  const visitedCount = stops.filter((s) => s.status === "visited").length;
  return {
    asOf: new Date(nowMs).toISOString(),
    locationFresh,
    visitedCount,
    remainingCount: stops.length - visitedCount,
    stops,
  };
}

export async function fetchTripProgress(trip, visitedStopIds = [], position = null, signal) {
  const known = getKnownStopIds(trip);
  const validIds = Array.from(new Set((visitedStopIds || []).filter((id) => known.has(id))));
  const payload = {
    itinerary: trip,
    visitedStopIds: validIds,
  };
  if (
    position?.coordinates &&
    Number.isFinite(position.accuracyMeters) &&
    position.accuracyMeters >= 0 &&
    position.accuracyMeters <= 1000 &&
    typeof position.capturedAt === "string"
  ) {
    payload.position = {
      coordinates: {
        lat: Number(position.coordinates.lat),
        lng: Number(position.coordinates.lng),
      },
      accuracyMeters: Number(position.accuracyMeters),
      capturedAt: position.capturedAt,
    };
  }
  return api("/itineraries/progress", payload, signal);
}
