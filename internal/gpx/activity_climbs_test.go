package gpx

import (
	"encoding/json"
	"math"
	"os"
	"sort"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

var climbsTestStart = time.Date(2026, 5, 1, 8, 0, 0, 0, time.UTC)

// trailStreams builds a deterministic trail recording: points every ~10 m
// heading north, 1 sample/s, with the given elevation profile as a list of
// (horizontal metres, elevation change) legs. HR rises with slope.
func trailStreams(legs [][2]float64) ActivityStreams {
	const stepM = 10.0
	const metresPerDegreeLat = 111_195.0
	var s ActivityStreams
	lat, ele, t := 42.0, 500.0, 0
	appendSample := func(slope float64) {
		s.LatLng = append(s.LatLng, [2]float64{lat, -8.0})
		s.Altitude = append(s.Altitude, ele)
		s.Time = append(s.Time, t)
		s.HeartRate = append(s.HeartRate, 140+math.Max(slope, 0)*100)
	}
	appendSample(0)
	for _, leg := range legs {
		steps := int(leg[0] / stepM)
		dEle := leg[1] / float64(steps)
		slope := leg[1] / leg[0]
		for i := 0; i < steps; i++ {
			lat += stepM / metresPerDegreeLat
			ele += dEle
			// Uphill is slower: 3 s per 10 m flat, up to ~10 s steep.
			t += 3 + int(math.Max(slope, 0)*30)
			appendSample(slope)
		}
	}
	return s
}

// Profile with four separated climbs of 120, 300, 80 and 200 m D+.
func fourClimbProfile() [][2]float64 {
	return [][2]float64{
		{500, 0},
		{1200, 120}, // climb A: 120 m
		{1500, -150},
		{3000, 300}, // climb B: 300 m (the big one)
		{1500, -200},
		{800, 80}, // climb C: 80 m
		{1000, -100},
		{1600, 200}, // climb D: 200 m
		{2000, -250},
	}
}

func TestTopActivityClimbs_ReturnsTopThreeByGain(t *testing.T) {
	result, err := TopActivityClimbs(trailStreams(fourClimbProfile()), climbsTestStart, 3)
	require.NoError(t, err)
	require.Empty(t, result.Reason)
	require.Len(t, result.Climbs, 3)

	gains := []float64{result.Climbs[0].GainM, result.Climbs[1].GainM, result.Climbs[2].GainM}
	require.InDeltaSlice(t, []float64{300, 200, 120}, gains, 1)
	for i, c := range result.Climbs {
		require.Equal(t, i+1, c.Rank)
		require.Less(t, c.StartIdx, c.EndIdx)
		require.Less(t, c.StartKm, c.EndKm)
	}

	// The biggest climb starts after the first climb and its descent (~3.2 km)
	// and covers ~3 km at 10 %.
	big := result.Climbs[0]
	require.InDelta(t, 3.2, big.StartKm, 0.05)
	require.InDelta(t, 3000, big.DistanceM, 20)
	require.InDelta(t, 10, big.AvgSlopePct, 0.2)
	require.InDelta(t, 10, big.MaxSlopePct, 0.5)
	require.InDelta(t, 500+120-150, big.StartEleM, 1)
}

func TestTopActivityClimbs_EnrichesWithTimeVAMAndHR(t *testing.T) {
	result, err := TopActivityClimbs(trailStreams(fourClimbProfile()), climbsTestStart, 1)
	require.NoError(t, err)
	require.Len(t, result.Climbs, 1)
	c := result.Climbs[0]

	// 300 steps of 10 m at 10 % → 3 + 3 = 6 s each → 1800 s, VAM 600 m/h.
	require.NotNil(t, c.DurationS)
	require.Equal(t, 1800, *c.DurationS)
	require.NotNil(t, c.VAM)
	require.InDelta(t, 600, *c.VAM, 1)
	require.NotNil(t, c.AvgHR)
	require.NotNil(t, c.MaxHR)
	require.InDelta(t, 150, *c.MaxHR, 0.01)
	require.Greater(t, *c.AvgHR, 140.0)
}

func TestTopActivityClimbs_LimitAndDefault(t *testing.T) {
	streams := trailStreams(fourClimbProfile())

	all, err := TopActivityClimbs(streams, climbsTestStart, MaxActivityClimbsLimit)
	require.NoError(t, err)
	require.Len(t, all.Climbs, 4)
	require.True(t, sort.SliceIsSorted(all.Climbs, func(i, j int) bool {
		return all.Climbs[i].GainM > all.Climbs[j].GainM
	}))

	def, err := TopActivityClimbs(streams, climbsTestStart, 0)
	require.NoError(t, err)
	require.Len(t, def.Climbs, DefaultActivityClimbsLimit)
}

func TestTopActivityClimbs_FlatActivity(t *testing.T) {
	result, err := TopActivityClimbs(trailStreams([][2]float64{{5000, 20}}), climbsTestStart, 3)
	require.NoError(t, err)
	require.NotNil(t, result.Climbs)
	require.Empty(t, result.Climbs)
	require.Equal(t, ClimbsReasonNoClimbs, result.Reason)
}

func TestTopActivityClimbs_NoAltitude(t *testing.T) {
	streams := trailStreams(fourClimbProfile())
	streams.Altitude = nil

	result, err := TopActivityClimbs(streams, climbsTestStart, 3)
	require.NoError(t, err)
	require.NotNil(t, result.Climbs)
	require.Empty(t, result.Climbs)
	require.Equal(t, ClimbsReasonNoAltitude, result.Reason)
}

func TestTopActivityClimbs_NoLatLng(t *testing.T) {
	result, err := TopActivityClimbs(ActivityStreams{Altitude: []float64{1, 2, 3}}, climbsTestStart, 3)
	require.NoError(t, err)
	require.Empty(t, result.Climbs)
	require.Equal(t, ClimbsReasonNoStreams, result.Reason)
}

func TestTopActivityClimbs_WithoutTimeOrHR(t *testing.T) {
	streams := trailStreams(fourClimbProfile())
	streams.Time = nil
	streams.HeartRate = nil

	result, err := TopActivityClimbs(streams, climbsTestStart, 3)
	require.NoError(t, err)
	require.Len(t, result.Climbs, 3)
	for _, c := range result.Climbs {
		require.Nil(t, c.DurationS)
		require.Nil(t, c.VAM)
		require.Nil(t, c.AvgHR)
		require.Nil(t, c.MaxHR)
	}
}

func TestTopActivityClimbs_TruncatesMismatchedStreams(t *testing.T) {
	streams := trailStreams(fourClimbProfile())
	streams.Altitude = streams.Altitude[:len(streams.Altitude)-50]

	result, err := TopActivityClimbs(streams, climbsTestStart, 3)
	require.NoError(t, err)
	require.Len(t, result.Climbs, 3)
	for _, c := range result.Climbs {
		require.Less(t, c.EndIdx, len(streams.Altitude))
	}
}

// Parity: the same track analysed as a GPX route and as activity streams
// yields the same climbs.
func TestTopActivityClimbs_ParityWithGPXAnalysis(t *testing.T) {
	file, err := os.Open("testdata/climb.gpx")
	require.NoError(t, err)
	t.Cleanup(func() { require.NoError(t, file.Close()) })
	track, err := Parser{}.Parse(file)
	require.NoError(t, err)

	gpxClimbs, err := ClimbService{}.FindAllClimbs(track)
	require.NoError(t, err)
	require.NotEmpty(t, gpxClimbs, "fixture must contain at least one climb")
	sort.SliceStable(gpxClimbs, func(i, j int) bool { return gpxClimbs[i].GainM > gpxClimbs[j].GainM })

	start := *track.Points[0].Time
	var streams ActivityStreams
	for _, p := range track.Points {
		streams.LatLng = append(streams.LatLng, [2]float64{p.Lat, p.Lon})
		streams.Altitude = append(streams.Altitude, *p.Ele)
		streams.Time = append(streams.Time, int(p.Time.Sub(start).Seconds()))
	}

	result, err := TopActivityClimbs(streams, start, MaxActivityClimbsLimit)
	require.NoError(t, err)
	require.Len(t, result.Climbs, len(gpxClimbs))
	for i, want := range gpxClimbs {
		got := result.Climbs[i]
		require.Equal(t, want.StartIdx, got.StartIdx)
		require.Equal(t, want.EndIdx, got.EndIdx)
		require.InDelta(t, want.GainM, got.GainM, 0.5)
		require.InDelta(t, want.DistanceM, got.DistanceM, 0.5)
		require.InDelta(t, want.AvgSlopePct, got.AvgSlopePct, 0.05)
	}
}

func TestParseActivityStreams(t *testing.T) {
	raw := map[string]json.RawMessage{
		"latlng":    json.RawMessage(`[[42.1,-8.1],[42.2,-8.2]]`),
		"altitude":  json.RawMessage(`[100.5,110]`),
		"time":      json.RawMessage(`[0,5]`),
		"heartrate": json.RawMessage(`null`),
		"cadence":   json.RawMessage(`[80,82]`),
	}
	s, err := ParseActivityStreams(raw)
	require.NoError(t, err)
	require.Equal(t, [][2]float64{{42.1, -8.1}, {42.2, -8.2}}, s.LatLng)
	require.Equal(t, []float64{100.5, 110}, s.Altitude)
	require.Equal(t, []int{0, 5}, s.Time)
	require.Nil(t, s.HeartRate)

	_, err = ParseActivityStreams(map[string]json.RawMessage{"altitude": json.RawMessage(`{"bad":1}`)})
	require.Error(t, err)
}

func TestParseActivityStreams_NullSamplesAndBadOptionalStreams(t *testing.T) {
	s, err := ParseActivityStreams(map[string]json.RawMessage{
		"latlng":    json.RawMessage(`[[42.1,-8.1],[42.2,-8.2],[42.3,-8.3]]`),
		"altitude":  json.RawMessage(`[100,null,120]`),
		"time":      json.RawMessage(`"nope"`),
		"heartrate": json.RawMessage(`{"bad":1}`),
	})
	require.NoError(t, err)
	require.Len(t, s.LatLng, 3)
	require.Nil(t, s.Altitude, "an altitude stream with gaps must not be zero-filled")
	require.Nil(t, s.Time)
	require.Nil(t, s.HeartRate)
	_, reason := s.Track(climbsTestStart)
	require.Equal(t, ClimbsReasonNoAltitude, reason)

	s, err = ParseActivityStreams(map[string]json.RawMessage{
		"latlng":   json.RawMessage(`[[42.1,-8.1],null]`),
		"altitude": json.RawMessage(`[100,120]`),
	})
	require.NoError(t, err)
	require.Nil(t, s.LatLng)
	_, reason = s.Track(climbsTestStart)
	require.Equal(t, ClimbsReasonNoStreams, reason)
}
