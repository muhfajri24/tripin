import {
  loadTrips,
  saveTrip,
  findTrip,
  deleteTrip,
  resolveTrip,
  isItinerary,
} from "./itineraryStorage";
import { navigationLinks, formatPlaceQuery } from "./googleMapsService";
import { api } from "./plannerApi";
import { initialForm, parseBudgetInput, toRequest } from "../components/PreferenceForm";
const fs = require("fs");
const path = require("path");
const fixture = () =>
  JSON.parse(
    fs.readFileSync(
      path.resolve(
        process.cwd(),
        "../contracts/fixtures/valid/itinerary-snapshot.json",
      ),
      "utf8",
    ),
  );
beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());
test("guest storage starts empty, supports multiple trips and deletion", () => {
  expect(loadTrips()).toEqual([]);
  const a = fixture(),
    b = { ...fixture(), id: "another-id" };
  saveTrip(a);
  saveTrip(b);
  expect(loadTrips()).toHaveLength(2);
  expect(findTrip("missing")).toBeNull();
  deleteTrip(a.id);
  expect(findTrip(a.id)).toBeNull();
  expect(findTrip(b.id).id).toBe(b.id);
});
test("storage failure never claims success", () => {
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  expect(() => saveTrip(fixture())).toThrow("belum tersimpan");
});
test("corrupt storage is not overwritten", () => {
  localStorage.setItem("tripin_guest_itineraries_v1", "broken");
  expect(() => saveTrip(fixture())).toThrow("tidak dapat dibaca");
  expect(localStorage.getItem("tripin_guest_itineraries_v1")).toBe("broken");
});
test("Maps splits mobile routes when above 8 waypoints, keeping Lokasi Anda first and preserving stop order", () => {
  const places = Array.from({ length: 9 }, (_, i) => ({
    id: `p${i}`,
    coordinates: { lat: 0, lng: 110 + i / 100 },
  }));
  const day = {
    startAnchor: { lat: 0, lng: 109 },
    endAnchor: { lat: 0, lng: 111 },
    stops: places.map((p) => ({ placeId: p.id })),
  };
  const links = navigationLinks(day, places, { hasLodging: true });
  expect(links).toHaveLength(2);
  const firstOrigin = new URL(links[0]).searchParams.get("origin");
  expect(firstOrigin).toBeNull();
  const reconstructed = [];
  links.forEach((link, i) => {
    expect(link.length).toBeLessThanOrEqual(2048);
    const u = new URL(link);
    expect(u.searchParams.get("travelmode")).toBe("driving");
    const mid = (u.searchParams.get("waypoints") || "")
      .split("|")
      .filter(Boolean);
    expect(mid.length).toBeLessThanOrEqual(8);
    const points = [
      ...(i ? [u.searchParams.get("origin")] : []),
      ...mid,
      u.searchParams.get("destination"),
    ];
    reconstructed.push(...(i ? points.slice(1) : points));
  });
  expect(reconstructed).toEqual([
    ...places.map((p) => `0,${p.coordinates.lng}`),
    "0,111",
  ]);
});
test("Maps keeps user location as origin and places all 4 stops in waypoints and destination", () => {
  const places = [
    { id: "p1", name: "Markas Gerunduk", address: "Kota Padang", coordinates: { lat: -0.949, lng: 100.362 } },
    { id: "p2", name: "Kebudayaan Sumatera Barat", address: "Padang", coordinates: { lat: -0.946, lng: 100.365 } },
    { id: "p3", name: "Monumen Bank Dagang Negara", address: "Padang Barat", coordinates: { lat: -0.905, lng: 100.351 } },
    { id: "p4", name: "Benteng Jepang Gunung Pangilun", address: "Padang", coordinates: { lat: -0.916, lng: 100.371 } },
  ];
  const day = {
    startAnchor: { lat: -0.92476, lng: 100.36326 },
    endAnchor: { lat: -0.92476, lng: 100.36326 },
    stops: places.map((p) => ({ placeId: p.id })),
  };
  const links = navigationLinks(day, places, { hasLodging: false, destinationName: "Padang" });
  expect(links).toHaveLength(1);
  const u = new URL(links[0]);
  expect(u.searchParams.get("origin")).toBeNull();
  expect(u.searchParams.get("waypoints").split("|")).toEqual([
    formatPlaceQuery(places[0], "Padang"),
    formatPlaceQuery(places[1], "Padang"),
    formatPlaceQuery(places[2], "Padang"),
  ]);
  expect(u.searchParams.get("destination")).toBe(formatPlaceQuery(places[3], "Padang"));
  const gpsLinks = navigationLinks(day, places, {
    hasLodging: false,
    destinationName: "Padang",
    originCoords: { lat: -0.95, lng: 100.36 },
  });
  expect(new URL(gpsLinks[0]).searchParams.get("origin")).toBe("-0.95,100.36");
  expect(parseBudgetInput("8000.000")).toBe(8000000);
});
test("Maps omits synthetic city centroid origin when only 1 stop is recommended without lodging", () => {
  const places = [
    {
      id: "osm-node-1",
      name: "Jumbo Seafood",
      address: "Putri Hijau, Medan",
      coordinates: { lat: 3.5953059, lng: 98.6762214 },
    },
  ];
  const day = {
    startAnchor: { lat: 3.5894617, lng: 98.6741623 },
    endAnchor: { lat: 3.5894617, lng: 98.6741623 },
    stops: [{ placeId: "osm-node-1" }],
  };
  const links = navigationLinks(day, places, { hasLodging: false, destinationName: "Medan" });
  expect(links).toHaveLength(1);
  const u = new URL(links[0]);
  expect(u.searchParams.get("origin")).toBeNull();
  expect(u.searchParams.get("destination")).toBe("Jumbo Seafood, Medan");
  expect(u.searchParams.get("travelmode")).toBe("driving");
});
test("Maps returns empty list when day has 0 stops without lodging", () => {
  const day = {
    startAnchor: { lat: 3.5894617, lng: 98.6741623 },
    endAnchor: { lat: 3.5894617, lng: 98.6741623 },
    stops: [],
  };
  expect(navigationLinks(day, [], { hasLodging: false, destinationName: "Medan" })).toEqual([]);
});
test("Maps rejects missing coordinates", () => {
  expect(() =>
    navigationLinks(
      {
        startAnchor: { lat: 0, lng: 0 },
        endAnchor: { lat: 0, lng: 0 },
        stops: [{ placeId: "unknown" }],
      },
      [],
    ),
  ).toThrow("Koordinat");
});
test("review form normalizes per-person budget and 3-day lodging", () => {
  const f = {
    ...initialForm(),
    date: "2026-12-01",
    days: 3,
    adults: 2,
    budget: 500000,
    basis: "person",
    lodging: "hotel",
    rooms: 2,
    objective: "travel_time",
    food: 35000,
    hotel: 250000,
    vehicle: 80000,
  };
  const r = toRequest(f);
  expect(r.budget.totalIdr).toBe(1000000);
  expect(r.budget.originalBasis).toBe("person");
  expect(r.lodging.nights).toBe(2);
  expect(r.lodging.rooms).toBe(2);
  expect(r.dayWindows.map((d) => d.date)).toEqual([
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
  ]);
  expect(r.objective).toBe("travel_time");
  expect(r.costAssumptions).toEqual({
    foodPersonIdr: 35000,
    lodgingRoomNightIdr: 250000,
    vehicleDayIdr: 80000,
  });
});
test("canonical fixture round-trips through review with group total intact", () => {
  const r = fixture().request;
  const normalized = toRequest(initialForm(r));
  expect(normalized.budget.totalIdr).toBe(r.budget.totalIdr);
  expect(normalized.arrivalAnchor).toEqual(r.arrivalAnchor);
  expect(normalized.dayWindows).toEqual(r.dayWindows);
});

test("PreferenceForm lodging assumption maintains room and night counts without booking claim", () => {
  const f = {
    ...initialForm(),
    days: 4,
    rooms: 3,
    lodging: "yog-phoenix",
  };
  const req = toRequest(f);
  expect(req.lodging.rooms).toBe(3);
  expect(req.lodging.nights).toBe(3);
  expect(req.lodging.placeId).toBe("yog-phoenix");
});

test("national itinerary keeps city name and can be saved locally", () => {
  const trip = fixture();
  trip.request.destinationId = "osm--692185_10760708";
  trip.request.destinationName = "Bandung";
  trip.places.forEach((place) => { place.destinationId = trip.request.destinationId; });
  expect(isItinerary(trip)).toBe(true);
  saveTrip(trip);
  expect(loadTrips()[0].request.destinationName).toBe("Bandung");
});
test("API surfaces backend field errors and never substitutes mock", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    json: async () => ({
      error: { message: "Invalid", fields: { budget: "must be positive" } },
    }),
  });
  await expect(api("/itineraries/plan", {})).rejects.toThrow(
    "must be positive",
  );
});

test("saved revision wins over stale navigation state on reload", () => {
  const old = fixture();
  const latest = { ...fixture(), revision: 5 };
  saveTrip(latest);
  expect(resolveTrip(old.id, old).trip.revision).toBe(5);
  expect(resolveTrip(old.id, { ...latest, revision: 6 }).trip.revision).toBe(6);
});

test("structurally corrupt JSON cannot render or overwrite saved trips", () => {
  const trip = fixture();
  trip.days = [];
  const raw = JSON.stringify({version: 1, trips: [trip]});
  localStorage.setItem("tripin_guest_itineraries_v1", raw);
  expect(() => loadTrips()).toThrow("tidak dapat dibaca");
  expect(() => saveTrip(fixture())).toThrow("tidak dapat dibaca");
  expect(localStorage.getItem("tripin_guest_itineraries_v1")).toBe(raw);
});

test("multi-day itineraries up to 14 days (e.g. 7 days) pass validation and save locally", () => {
  const base = fixture();
  const baseDay = base.days[0];
  const days = Array.from({ length: 7 }, (_, i) => ({
    ...baseDay,
    date: `2026-12-${String(3 + i).padStart(2, "0")}`,
    stops: i === 0 ? baseDay.stops : [],
  }));
  const sevenDayTrip = {
    ...base,
    id: "trip-7-days",
    request: {
      ...base.request,
      days: 7,
      startDate: "2026-12-03",
      dayWindows: days.map((d) => ({ date: d.date, start: "08:00", end: "20:00" })),
      lodging: base.request.lodging ? { ...base.request.lodging, nights: 6 } : null,
    },
    days,
  };
  expect(isItinerary(sevenDayTrip)).toBe(true);
  saveTrip(sevenDayTrip);
  expect(loadTrips().some((t) => t.id === "trip-7-days")).toBe(true);
});
