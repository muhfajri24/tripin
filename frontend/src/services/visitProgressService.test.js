import {
  computeLocalProgress,
  loadVisitedStopIds,
  saveVisitedStopIds,
} from "./visitProgressService";

const sampleTrip = {
  id: "trip-jogja-1",
  places: [
    { id: "p1", name: "Museum Sandi", coordinates: { lat: -7.78432, lng: 110.37122 } },
    { id: "p2", name: "Museum Batik Yogyakarta", coordinates: { lat: -7.7959, lng: 110.37764 } },
    { id: "p3", name: "Museum Dewantara Kirti Griya", coordinates: { lat: -7.80506, lng: 110.37819 } },
  ],
  days: [
    {
      date: "2026-12-03",
      stops: [
        { id: "s1", placeId: "p1", dayIndex: 0, arrivalAt: "2026-12-03T08:10:00+07:00", status: "planned" },
        { id: "s2", placeId: "p2", dayIndex: 0, arrivalAt: "2026-12-03T09:45:00+07:00", status: "planned" },
        { id: "s3", placeId: "p3", dayIndex: 0, arrivalAt: "2026-12-03T13:10:00+07:00", status: "planned" },
      ],
    },
  ],
};

beforeEach(() => localStorage.clear());

test("marking 1 of 3 stops visited leaves 2 remaining stops", () => {
  const saved = saveVisitedStopIds(sampleTrip, ["s1"]);
  expect(saved).toEqual(["s1"]);

  const prog = computeLocalProgress(sampleTrip, saved, null, Date.parse("2026-12-03T09:00:00+07:00"));
  expect(prog.visitedCount).toBe(1);
  expect(prog.remainingCount).toBe(2);
  expect(prog.stops.filter((s) => s.status !== "visited").map((s) => s.name)).toEqual([
    "Museum Batik Yogyakarta",
    "Museum Dewantara Kirti Griya",
  ]);
  expect(localStorage.getItem("tripin_visited_stops_v1")).not.toContain("-7.78432");
});

test("fresh accurate GPS marks stop within 150m as nearby without auto-marking visited", () => {
  const nowMs = Date.parse("2026-12-03T08:15:00+07:00");
  const pos = {
    coordinates: { lat: -7.7844, lng: 110.37125 },
    accuracyMeters: 20,
    capturedAt: new Date(nowMs - 10_000).toISOString(),
  };
  const prog = computeLocalProgress(sampleTrip, [], pos, nowMs);
  expect(prog.locationFresh).toBe(true);
  expect(prog.stops[0].status).toBe("nearby");
  expect(prog.stops[0].distanceMeters).toBeLessThanOrEqual(150);
  expect(prog.visitedCount).toBe(0);
  expect(prog.remainingCount).toBe(3);
});

test("stale or inaccurate GPS leaves locationFresh false and reconciles replanned stops", () => {
  saveVisitedStopIds(sampleTrip, ["s1", "s2"]);
  const replanned = {
    ...sampleTrip,
    days: [{ ...sampleTrip.days[0], stops: sampleTrip.days[0].stops.slice(1) }],
  };
  expect(loadVisitedStopIds(replanned)).toEqual(["s2"]);

  const nowMs = Date.parse("2026-12-03T08:15:00+07:00");
  const stale = computeLocalProgress(
    replanned,
    ["s2"],
    {
      coordinates: { lat: -7.7959, lng: 110.37764 },
      accuracyMeters: 15,
      capturedAt: new Date(nowMs - 180_000).toISOString(),
    },
    nowMs,
  );
  expect(stale.locationFresh).toBe(false);
  expect(stale.stops.find((s) => s.stopId === "s3").status).toBe("not_visited");
});
