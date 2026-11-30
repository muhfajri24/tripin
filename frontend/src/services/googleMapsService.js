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

export function navigationLinks(day, places, options = {}) {
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const destinationName = options.destinationName || "";
  const hasLodging = Boolean(options.hasLodging);

  const stopPoints = day.stops.map((s) => {
    const place = byId[s.placeId];
    return {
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

  let routePoints;
  if (hasLodging) {
    const lodgingQuery = formatPlaceQuery(options.lodgingPlace, destinationName);
    routePoints = [
      { coords: day.startAnchor, query: lodgingQuery },
      ...stopPoints,
      { coords: day.endAnchor, query: lodgingQuery },
    ];
  } else if (stopPoints.length >= 2) {
    // Route directly between real stops rather than injecting synthetic city centroid anchors
    routePoints = stopPoints;
  } else {
    routePoints = [
      { coords: day.startAnchor, query: "" },
      ...stopPoints,
    ];
    if (stopPoints.length === 0) {
      routePoints.push({ coords: day.endAnchor, query: "" });
    }
  }

  const maxSpan = options.maxWaypoints ? options.maxWaypoints + 1 : 9;
  const links = [];
  for (let i = 0; i < routePoints.length - 1; ) {
    let end = Math.min(i + maxSpan, routePoints.length - 1);
    let url;
    do {
      const params = new URLSearchParams({
        api: "1",
        origin: pointToken(routePoints[i]),
        destination: pointToken(routePoints[end]),
        travelmode: "driving",
      });
      if (end - i > 1) {
        params.set(
          "waypoints",
          routePoints
            .slice(i + 1, end)
            .map(pointToken)
            .join("|"),
        );
      }
      url = `https://www.google.com/maps/dir/?${params}`;
      if (url.length <= 2048) break;
      end--;
    } while (end > i);
    if (end <= i) throw new Error("URL navigasi terlalu panjang.");
    links.push(url);
    i = end;
  }
  return links;
}
