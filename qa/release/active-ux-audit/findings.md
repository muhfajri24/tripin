# Active page UX audit — 29 Nov 2026

Source: `node qa/active-ux-audit.cjs` on a fresh local FastAPI process serving the production frontend build. The machine-readable result and desktop/mobile screenshots are in this directory. This audit covers Home, Plan, My Trips, Discovery, and Dashboard at 1440×960 and 390×844. It checks HTTP load, page errors, horizontal overflow, the first keyboard focus target, control labels, and Home scrolling. It does not replace a physical-device or full itinerary E2E test.

| Priority | Finding and reproduction | Owner / follow-up |
| --- | --- | --- |
| P0 | Home mode examples and island cards had hardcoded IDR/time figures and mock `UMKM`/`Hidden Gem` badges without supporting evidence. Open `/`, scroll to mode and Explore examples. | FE #23/#32: examples are now explicitly labeled; mock business/hidden-gem badges removed. |
| P0 | Discovery mapping discarded canonical identity and local-business evidence; the itinerary showed `Rp0` when all local-business ledger items had unknown cost. Open `/discovery` or a result with an unknown local ledger item. | FE #23/#19: map checked evidence and show `Belum diketahui` for unknown totals. |
| P0 | Dashboard with no saved trip displayed generated example trips as if they were user history. Open `/dashboard` in a fresh browser profile. | FE #42: dashboard now shows the empty state by default; examples require explicit `?demo=1`. Both desktop and mobile empty states passed the rerun. |
| P1 | National destination lookup can remain in a loading state beyond 30 seconds when the external place source is unavailable; the browser run for Banten is in `qa/release/national-provider-outage-2026-11-29.json`. | BE/QA #31 and DE #48: provider reliability, coverage, and bounded fallback still need verification. |
| P1 | The local demo contains only a limited vetted planner catalog plus labeled demo samples. Passing the local audit does not establish complete national place coverage or live parity. | DE #24/#33/#48 and QA #36. |

The audit did not find a page crash or document-level horizontal overflow on the five routes at either viewport. On Home, the first keyboard target is the labeled logo link and programmatic scrolling reaches the bottom. Source metadata and any business classification still require record-level review before a full release claim.
