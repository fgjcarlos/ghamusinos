# Activities API

All routes are under `/api/v1` and require authentication. `{id}` is the Strava activity id (an integer); an activity of another user is indistinguishable from a missing one (`404`). Errors use RFC 9457 `application/problem+json`.

## Climbs

- `GET /activities/{id}/climbs?limit=3`: the climbs with the most positive elevation gain (D+) of one activity, ordered by D+ descending (ties: earliest first). `limit` defaults to `3` and must be an integer between `1` and `10`; anything else returns `400` (issue #365).

Climbs are detected from the stored `latlng` and `altitude` streams with the same detector as the GPX lab (`internal/gpx/climbs.go`), so a route and the activity that ran it report the same climbs. A climb starts at the bottom of the valley and ends at the top; descents of more than 30 m end it, climbs under 30 m D+ are ignored and climbs less than 100 m apart are merged. They are computed on demand; there is no cache.

Response: `{activity_id, climbs, reason?}`. Each climb:

| Field | Unit | Meaning |
|---|---|---|
| `rank` | — | 1 = most D+ |
| `start_idx`, `end_idx` | sample | Indices into the activity streams (`GET /activities/{id}/streams`), for highlighting on map and profile |
| `start_km`, `end_km` | km | Position along the activity (2 decimals) |
| `distance_m` | m | Horizontal distance of the climb |
| `gain_m` | m | D+ (top minus bottom) |
| `start_ele_m`, `end_ele_m` | m | Elevation at bottom and top |
| `avg_slope_pct` | % | `gain_m / distance_m` |
| `max_slope_pct` | % | Steepest stretch of at least 100 m inside the climb (the climb's own average if shorter) |
| `duration_s` | s | Time from bottom to top; `null` without a `time` stream |
| `vam` | m/h | Real VAM, `gain_m / duration`; `null` without a `time` stream |
| `avg_hr`, `max_hr` | bpm | Over the climb; `null` without a `heartrate` stream |

An activity that cannot yield climbs is not an error: it returns `200` with `climbs: []` and a stable `reason`:

| `reason` | When |
|---|---|
| `streams_unavailable` | No `latlng` stream stored (use `POST /activities/{id}/streams/refresh`) |
| `no_altitude` | No `altitude` stream (e.g. treadmill or a device without barometer/GPS altitude) |
| `no_climbs` | Streams are fine but no climb reaches 30 m D+ |
