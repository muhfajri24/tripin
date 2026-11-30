# Road routing evaluation for Tripin (#39)

30 November 2026. This is a proposal for the post-MVP backlog. The current itinerary uses a distance and travel-time heuristic, and the UI labels that uncertainty. It does not promise road-optimal routes.

## Comparable benchmark before changing the planner

Freeze one 1-day, one 2-day, and one 3-day request per region with the same hotel anchor, transport mode, day windows, catalog version, budget and selected categories. For each request, compare the current planner and a road-routing candidate on: geocoding success, number of stops, estimated versus road distance/time per leg, total travel minutes, meal/day-window violations, unknown data count, plan response time, provider request count, and failure mode. Keep all original and alternative place IDs plus the provider response timestamp. Test at least one island, dense city and mountain route; report each separately rather than claiming a national optimum from one case.

## Provider and fallback decision

The public FOSSGIS routing server allows at most 1 request/second with a valid user agent and prohibits heavy usage and scraping. It is suitable for a very small controlled benchmark, not an unthrottled Tripin production backend ([policy](https://map.project-osrm.org/about.html)).

HeiGIT openrouteservice publishes daily and per-minute quotas for hosted directions, and its FAQ illustrates a standard limit of 2,000 directions/day and 40/minute. It says application API keys must stay server-side; 403/429 must be handled as quota failures ([FAQ](https://giscience.github.io/openrouteservice/v9.10.0/frequently-asked-questions)). The team must confirm its actual account quota and permitted use before integration.

Recommended next experiment: a server-side adapter behind an opt-in flag, hard request budget, timeouts, cached identical legs, and a visible fallback to the existing heuristic when the provider is unavailable. Never present fallback minutes as live traffic. Stop the experiment if the source license, quota, or accuracy is unsuitable. No API key or new routing request is required for the current release candidate.
