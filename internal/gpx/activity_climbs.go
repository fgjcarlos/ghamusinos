package gpx

import (
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"
)

// Activity climbs: the top-N climbs by D+ of a recorded activity (issue #365).
//
// The detection itself is ClimbService.FindAllClimbs, the same algorithm the
// GPX lab uses, so a route and the activity that ran it report the same
// climbs. This file only adapts activity streams to a Track and enriches each
// climb with what the recording adds over a route: elapsed time, real VAM and
// heart rate.

const (
	// DefaultActivityClimbsLimit is how many climbs the activity view shows.
	DefaultActivityClimbsLimit = 3
	// MaxActivityClimbsLimit caps ?limit= so the payload stays small.
	MaxActivityClimbsLimit = 10
	// maxSlopeWindowM is the horizontal window used for a climb's maximum
	// slope. A point-to-point slope over a few metres is GPS noise; 100 m is
	// the shortest stretch a runner would call "the steepest part".
	maxSlopeWindowM = 100.0
)

// Reasons returned when an activity yields no climbs. They are stable
// identifiers the client maps to copy; they are not errors.
const (
	ClimbsReasonNoStreams  = "streams_unavailable"
	ClimbsReasonNoAltitude = "no_altitude"
	ClimbsReasonNoClimbs   = "no_climbs"
)

// ActivityStreams is the subset of the stored Strava streams the climb
// detection needs. Indices are aligned: sample i of every stream describes the
// same instant. HeartRate is optional.
type ActivityStreams struct {
	LatLng    [][2]float64
	Altitude  []float64
	Time      []int
	HeartRate []float64
}

// ParseActivityStreams decodes the raw JSON streams stored in
// activity_streams, keyed by stream type. Missing streams stay nil; a stream
// that is present but malformed is an error.
func ParseActivityStreams(raw map[string]json.RawMessage) (ActivityStreams, error) {
	var s ActivityStreams
	decode := func(key string, dst any) error {
		data, ok := raw[key]
		if !ok || isNullJSON(data) {
			return nil
		}
		if err := json.Unmarshal(data, dst); err != nil {
			return fmt.Errorf("decode %s stream: %w", key, err)
		}
		return nil
	}
	// latlng and altitude carry the profile: a null sample inside them would
	// decode as 0 and invent distance or climbs, so a stream with gaps is
	// treated as missing (Track then reports the matching reason) instead of
	// being silently zero-filled.
	var latlng []*[2]float64
	if err := decode("latlng", &latlng); err != nil {
		return s, err
	}
	s.LatLng = derefAll(latlng)
	var altitude []*float64
	if err := decode("altitude", &altitude); err != nil {
		return s, err
	}
	s.Altitude = derefAll(altitude)
	// time and heartrate are optional enrichments: a malformed one is
	// dropped so the climbs are still computed.
	if err := decode("time", &s.Time); err != nil {
		s.Time = nil
	}
	if err := decode("heartrate", &s.HeartRate); err != nil {
		s.HeartRate = nil
	}
	return s, nil
}

// derefAll returns the values, or nil when any sample is null.
func derefAll[T any](in []*T) []T {
	out := make([]T, 0, len(in))
	for _, v := range in {
		if v == nil {
			return nil
		}
		out = append(out, *v)
	}
	return out
}

func isNullJSON(data json.RawMessage) bool {
	trimmed := strings.TrimSpace(string(data))
	return trimmed == "" || trimmed == "null"
}

// Track builds a Track from the streams. It returns a reason (and a nil
// track) when the streams cannot describe a climb profile. Streams of
// different lengths are truncated to the shortest one, which is how Strava
// behaves when a sensor drops out at the end of a recording.
func (s ActivityStreams) Track(startedAt time.Time) (*Track, string) {
	if len(s.LatLng) < 2 {
		return nil, ClimbsReasonNoStreams
	}
	if len(s.Altitude) < 2 {
		return nil, ClimbsReasonNoAltitude
	}
	n := min(len(s.LatLng), len(s.Altitude))
	hasTime := len(s.Time) >= n
	points := make([]Point, n)
	for i := 0; i < n; i++ {
		ele := s.Altitude[i]
		points[i] = Point{Lat: s.LatLng[i][0], Lon: s.LatLng[i][1], Ele: &ele}
		if hasTime {
			at := startedAt.Add(time.Duration(s.Time[i]) * time.Second)
			points[i].Time = &at
		}
	}
	return &Track{Points: points}, ""
}

// ActivityClimb is one climb of a recorded activity. StartIdx and EndIdx
// index the activity streams, so the client can highlight the climb on the
// map and the elevation profile it already draws from those streams.
type ActivityClimb struct {
	Rank        int      `json:"rank"`
	StartIdx    int      `json:"start_idx"`
	EndIdx      int      `json:"end_idx"`
	StartKm     float64  `json:"start_km"`
	EndKm       float64  `json:"end_km"`
	DistanceM   float64  `json:"distance_m"`
	GainM       float64  `json:"gain_m"`
	StartEleM   float64  `json:"start_ele_m"`
	EndEleM     float64  `json:"end_ele_m"`
	AvgSlopePct float64  `json:"avg_slope_pct"`
	MaxSlopePct float64  `json:"max_slope_pct"`
	DurationS   *int     `json:"duration_s"`
	VAM         *float64 `json:"vam"`
	AvgHR       *float64 `json:"avg_hr"`
	MaxHR       *float64 `json:"max_hr"`
}

// ActivityClimbsResult is the analysis of one activity. Climbs is never nil;
// Reason is set only when Climbs is empty.
type ActivityClimbsResult struct {
	Climbs []ActivityClimb `json:"climbs"`
	Reason string          `json:"reason,omitempty"`
}

// TopActivityClimbs detects every climb in the activity and returns the
// `limit` with the most D+, ordered by D+ descending (ties: earliest first).
func TopActivityClimbs(streams ActivityStreams, startedAt time.Time, limit int) (ActivityClimbsResult, error) {
	if limit <= 0 {
		limit = DefaultActivityClimbsLimit
	}
	track, reason := streams.Track(startedAt)
	if track == nil {
		return ActivityClimbsResult{Climbs: []ActivityClimb{}, Reason: reason}, nil
	}

	climbs, err := ClimbService{}.FindAllClimbs(track)
	if err != nil {
		return ActivityClimbsResult{}, fmt.Errorf("find climbs: %w", err)
	}
	if len(climbs) == 0 {
		return ActivityClimbsResult{Climbs: []ActivityClimb{}, Reason: ClimbsReasonNoClimbs}, nil
	}

	sort.SliceStable(climbs, func(i, j int) bool {
		if climbs[i].GainM != climbs[j].GainM {
			return climbs[i].GainM > climbs[j].GainM
		}
		return climbs[i].StartIdx < climbs[j].StartIdx
	})
	if len(climbs) > limit {
		climbs = climbs[:limit]
	}

	cumulative := cumulativeDistances(track.Points)
	out := make([]ActivityClimb, 0, len(climbs))
	for i, c := range climbs {
		out = append(out, enrichClimb(i+1, c, track.Points, cumulative, streams))
	}
	return ActivityClimbsResult{Climbs: out}, nil
}

func enrichClimb(rank int, c Climb, points []Point, cumulative []float64, streams ActivityStreams) ActivityClimb {
	ac := ActivityClimb{
		Rank:        rank,
		StartIdx:    c.StartIdx,
		EndIdx:      c.EndIdx,
		StartKm:     round(cumulative[c.StartIdx]/1000, 2),
		EndKm:       round(cumulative[c.EndIdx]/1000, 2),
		DistanceM:   round(c.DistanceM, 0),
		GainM:       round(c.GainM, 0),
		StartEleM:   round(*points[c.StartIdx].Ele, 0),
		EndEleM:     round(*points[c.EndIdx].Ele, 0),
		AvgSlopePct: round(c.AvgSlopePct, 1),
		MaxSlopePct: round(maxWindowSlope(points, cumulative, c.StartIdx, c.EndIdx), 1),
	}

	start, end := points[c.StartIdx].Time, points[c.EndIdx].Time
	if start != nil && end != nil {
		seconds := int(end.Sub(*start).Seconds())
		if seconds > 0 {
			ac.DurationS = &seconds
			vam := round(c.GainM/(float64(seconds)/3600), 0)
			ac.VAM = &vam
		}
	}

	if len(streams.HeartRate) > c.EndIdx {
		var sum, peak float64
		count := 0
		for _, hr := range streams.HeartRate[c.StartIdx : c.EndIdx+1] {
			if hr <= 0 {
				continue
			}
			sum += hr
			peak = math.Max(peak, hr)
			count++
		}
		if count > 0 {
			avg := round(sum/float64(count), 0)
			ac.AvgHR = &avg
			ac.MaxHR = &peak
		}
	}
	return ac
}

func cumulativeDistances(points []Point) []float64 {
	out := make([]float64, len(points))
	for i := 1; i < len(points); i++ {
		out[i] = out[i-1] + haversineDistanceM(points[i-1], points[i])
	}
	return out
}

// maxWindowSlope is the steepest average slope over any stretch of at least
// maxSlopeWindowM inside [start, end]. A climb shorter than the window falls
// back to its own average slope.
func maxWindowSlope(points []Point, cumulative []float64, start, end int) float64 {
	total := cumulative[end] - cumulative[start]
	if total <= 0 {
		return 0
	}
	if total < maxSlopeWindowM {
		return (*points[end].Ele - *points[start].Ele) / total * 100
	}
	best := math.Inf(-1)
	j := start
	for i := start; i <= end; i++ {
		if j < i {
			j = i
		}
		for j < end && cumulative[j]-cumulative[i] < maxSlopeWindowM {
			j++
		}
		span := cumulative[j] - cumulative[i]
		if span < maxSlopeWindowM {
			break
		}
		slope := (*points[j].Ele - *points[i].Ele) / span * 100
		best = math.Max(best, slope)
	}
	if math.IsInf(best, -1) {
		return 0
	}
	return best
}

func round(value float64, decimals int) float64 {
	factor := math.Pow(10, float64(decimals))
	return math.Round(value*factor) / factor
}
