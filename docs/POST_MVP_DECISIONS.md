# Tripin follow-up decisions — 29 November 2026

These are decisions for the former Parked items #39–#41. They do not certify a national release. PM authorized their evaluation in the current session. Implementation remains governed by the acceptance gates below.

## #39 — Road routing

The active backend uses Haversine distance with a detour factor and fixed driving speed (`backend/app/domain/planner.py`); it labels the result as an estimate. `frontend/src/services/routingService.js` contains a legacy public OSRM call, but active guest pages do not import it. Therefore the current itinerary cannot claim road distance, traffic-aware time, or globally optimal ordering.

OSRM is a candidate engine under its [BSD-2-Clause license](https://github.com/Project-OSRM/osrm-backend). The road data is [OpenStreetMap ODbL](https://www.openstreetmap.org/copyright); attribution and database obligations remain separate from the engine license. Do not make the public demo server a production dependency. A self-hosted instance needs an explicit host, extract refresh, memory/storage estimate, and monitoring before switching the planner.

Benchmark before adoption: freeze 20 origin–destination pairs across urban, rural, intercity, and island contexts, with the same coordinates and driving mode for both methods. Record baseline heuristic and candidate route distance/time, response latency p50/p95, failure rate, and whether a drivable route exists. Compare an independently checked road route for distance and feasibility; do not use either candidate's output as its own ground truth. Accept only if the candidate improves route feasibility and material distance error without breaching the approved hosting budget. Preserve the current estimated fallback with an explicit label when routing fails. Keep Google Maps handoff separate from optimization.

Decision: evaluation scope approved; engine integration remains gated by benchmark and hosting capacity. No global-optimum or real-traffic claim.

## #40 — Quality-based national catalog expansion

`qa/release/national-snapshot-audit.json` reports 13 bundled areas and 1,432 structurally valid OSM places: 497 attractions, 522 food places, and 413 lodgings. All have coordinates, but none has checked identity evidence, known opening hours, known prices, or checked local-business classification. Raja Ampat lacks the minimum attraction/food/lodging mix. Per-area collection dates for this legacy extract were not recorded, so they are `null` rather than being copied from the last file update.

Work in area-sized batches. For each batch, retain stable OSM ID, center, ODbL attribution, per-area collection timestamp, and source link. Reject duplicate IDs, out-of-area coordinates, invalid category/kind, and missing attraction/food/lodging mix before admitting the area to a planner-ready set. Store unknown hours, tariffs, room availability, and business classification as unknown. Add operator or government sources and checked dates for operational facts; do not infer them from an OSM name. Keep live discovery distinct from vetted planner data. Use a version/hash that changes with content and compare local/live payloads before promotion.

The public [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) limits requests and forbids systematic POI harvesting or client-side autocomplete. It may support bounded user-triggered destination lookup with proper identification and caching; planned bulk expansion needs a permitted extract or a suitable hosted/self-hosted provider. The [OSM data license](https://www.openstreetmap.org/copyright) requires attribution and ODbL handling.

PM scope: prioritize (1) a verified hotel and attraction/food mix for each release city, (2) source/date for price and hours, (3) live/local parity, then (4) additional areas. Effort is at least one data review cycle per city plus automation; do not infer a calendar commitment from the 1,432 raw names. #48 owns the current 14-area Jabodetabek inventory, while #24/#33/#35 own parity and operational evidence. National completeness is still open.

## #41 — Usability follow-up

Evidence: `qa/release/active-ux-audit/` covers five active routes on desktop/mobile and records verified P0/P1 findings. User screenshots in this project additionally show mobile search spacing, hotel selection, scroll, missing questions, and explanations as priorities. The latest local browser pass finds no document-level horizontal overflow, page error, or unlabeled control on those routes; it does not replace touch-device testing after a full itinerary is generated.

Next interaction scope: simplify the mobile brief and hotel selection, preserve the user's entered values across clarifications and network errors, expose source/unknown reasons beside recommendations, and ensure long-running lookup has actionable progress/error/retry. Measure completion rate, abandonment at each question, correction rate, time to usable itinerary, and touch/keyboard usability before adding motion or another framework. Login, booking, collaboration, and paid AI dependencies are not authorized by this evaluation. This is a bounded UX proposal; implementation remains in #17–#23/#30/#32 and must pass mobile/desktop browser QA.
