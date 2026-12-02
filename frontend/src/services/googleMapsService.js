const valid = (p) =>
  p &&
  Number.isFinite(p.lat) &&
  Number.isFinite(p.lng) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lng) <= 180;

const pair = (p) => `${p.lat},${p.lng}`;

export function cleanPlaceAddress(addr) {
  if (!addr) return "";
  return String(addr)
    .replace(/\s*,+\s*/g, ", ")
    .replace(/^,\s*|\s*,$/g, "")
    .trim();
}

/**
 * Formats a place into an accurate Google Maps query string using its real name and city,
 * avoiding raw-coordinate reverse-geocoding mismatches onto neighboring businesses.
 */
export function formatPlaceQuery(place, destinationName = "") {
  if (!place) return "";
  const city = String(destinationName || "").trim();
  if (place.name) {
    const cleanName = place.name.trim();
    if (city && !cleanName.toLowerCase().includes(city.toLowerCase())) {
      return `${cleanName}, ${city}`;
    }
    return cleanName;
  }
  if (valid(place.coordinates)) return pair(place.coordinates);
  return "";
}

function pointToken(point) {
  if (point.query) return point.query;
  return pair(point.coords);
}

/**
 * Builds a single-destination Google Maps directions URL without injecting a synthetic origin.
 */
export function stopDirectionLink(place, destinationName = "") {
  if (!place) return "";
  const destination =
    formatPlaceQuery(place, destinationName) ||
    (valid(place.coordinates) ? pair(place.coordinates) : "");
  if (!destination) return "";
  const params = new URLSearchParams({
    api: "1",
    destination,
    travelmode: "driving",
  });
  if (place.googlePlaceId) {
    params.set("destination_place_id", place.googlePlaceId);
  }
  return `https://www.google.com/maps/dir/?${params}`;
}

export function navigationLinks(day, places, options = {}) {
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const destinationName = options.destinationName || "";
  const hasLodging = Boolean(options.hasLodging);

  const stopPoints = day.stops.map((s) => {
    const place = byId[s.placeId];
    return {
      place,
      coords: place?.coordinates,
      query: place ? formatPlaceQuery(place, destinationName) : "",
    };
  });

  const allRawCoords = [
    day.startAnchor,
    ...stopPoints.map((sp) => sp.coords),
    day.endAnchor,
  ];
  if (!allRawCoords.every(valid)) {
    throw new Error("Koordinat rute belum lengkap.");
  }

  if (!hasLodging && stopPoints.length === 0) {
    return [];
  }

  // Segment 0 always begins at the user's live location (omit `origin` so Google Maps uses
  // "Lokasi Anda", or pass explicit GPS `originCoords`), and keeps ALL recommended stops
  // in exact itinerary order across `waypoints` + `destination`.
  const lodgingQuery = options.lodgingPlace
    ? formatPlaceQuery(options.lodgingPlace, destinationName)
    : "";
  const targets = hasLodging
    ? [...stopPoints, { coords: day.endAnchor, query: lodgingQuery }]
    : stopPoints;

  if (targets.length === 0) {
    return [];
  }

  const userOrigin = valid(options.originCoords) ? pair(options.originCoords) : null;
  const maxWaypoints = options.maxWaypoints || 8;
  const links = [];

  for (let i = 0; i < targets.length; ) {
    let end = Math.min(i + maxWaypoints, targets.length - 1);
    let url;
    do {
      const chunk = targets.slice(i, end + 1);
      const destPoint = chunk[chunk.length - 1];
      const waypointPoints = chunk.slice(0, -1);
      const params = new URLSearchParams({ api: "1" });
      if (i === 0) {
        if (userOrigin) {
          params.set("origin", userOrigin);
        }
      } else {
        params.set("origin", pointToken(targets[i - 1]));
      }
      params.set("destination", pointToken(destPoint));
      if (chunk.length === 1 && i === 0 && destPoint.place?.googlePlaceId) {
        params.set("destination_place_id", destPoint.place.googlePlaceId);
      }
      if (waypointPoints.length > 0) {
        params.set("waypoints", waypointPoints.map(pointToken).join("|"));
      }
      params.set("travelmode", "driving");
      url = `https://www.google.com/maps/dir/?${params}`;
      if (url.length <= 2048) break;
      end--;
    } while (end >= i);
    if (end < i) throw new Error("URL navigasi terlalu panjang.");
    links.push(url);
    i = end + 1;
  }
  return links;
}
