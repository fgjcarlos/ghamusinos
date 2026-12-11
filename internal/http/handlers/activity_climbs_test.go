package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/stretchr/testify/require"

	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/gpx"
)

// climbStreams returns latlng/altitude/time streams for a profile with two
// climbs: 100 m D+ then 250 m D+, separated by a 150 m descent.
func climbStreams(activity sqlc.Activity) []sqlc.ActivityStream {
	var latlng, altitude, times []string
	lat, ele, t := 42.0, 500.0, 0
	add := func() {
		latlng = append(latlng, fmt.Sprintf("[%.6f,-8.0]", lat))
		altitude = append(altitude, fmt.Sprintf("%.1f", ele))
		times = append(times, fmt.Sprint(t))
	}
	add()
	for _, leg := range [][2]float64{{1000, 100}, {1500, -150}, {2500, 250}, {500, 0}} {
		steps := int(leg[0] / 10)
		for i := 0; i < steps; i++ {
			lat += 10 / 111195.0
			ele += leg[1] / float64(steps)
			t += 5
			add()
		}
	}
	return []sqlc.ActivityStream{
		{ActivityID: activity.ID, StreamType: "latlng", Data: []byte("[" + strings.Join(latlng, ",") + "]")},
		{ActivityID: activity.ID, StreamType: "altitude", Data: []byte("[" + strings.Join(altitude, ",") + "]")},
		{ActivityID: activity.ID, StreamType: "time", Data: []byte("[" + strings.Join(times, ",") + "]")},
	}
}

func climbsRequest(t *testing.T, idStr, query string) *http.Request {
	t.Helper()
	req := streamsRequest(t, http.MethodGet, streamsTestUser(), idStr)
	req.URL.RawQuery = query
	return req
}

func decodeClimbs(t *testing.T, rec *httptest.ResponseRecorder) activityClimbsResponse {
	t.Helper()
	var body activityClimbsResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
	return body
}

func TestGetActivityClimbs_ReturnsClimbsOrderedByGain(t *testing.T) {
	activity := streamsTestActivity()
	store := &fakeActivityStreamsStore{activity: activity, streams: climbStreams(activity)}

	rec := httptest.NewRecorder()
	GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", ""))

	require.Equal(t, http.StatusOK, rec.Code)
	body := decodeClimbs(t, rec)
	require.Equal(t, "00000000-0000-0000-0000-000000000002", body.ActivityID)
	require.Empty(t, body.Reason)
	require.Len(t, body.Climbs, 2)
	require.InDelta(t, 250, body.Climbs[0].GainM, 1)
	require.InDelta(t, 100, body.Climbs[1].GainM, 1)
	require.Equal(t, 1, body.Climbs[0].Rank)
	require.NotNil(t, body.Climbs[0].VAM)
}

func TestGetActivityClimbs_Limit(t *testing.T) {
	activity := streamsTestActivity()
	store := &fakeActivityStreamsStore{activity: activity, streams: climbStreams(activity)}

	rec := httptest.NewRecorder()
	GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", "limit=1"))
	require.Equal(t, http.StatusOK, rec.Code)
	require.Len(t, decodeClimbs(t, rec).Climbs, 1)

	for _, bad := range []string{"limit=0", "limit=11", "limit=abc"} {
		rec := httptest.NewRecorder()
		GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", bad))
		require.Equal(t, http.StatusBadRequest, rec.Code, bad)
	}
}

func TestGetActivityClimbs_NoAltitude_ReturnsEmptyWithReason(t *testing.T) {
	activity := streamsTestActivity()
	streams := climbStreams(activity)
	store := &fakeActivityStreamsStore{activity: activity, streams: []sqlc.ActivityStream{streams[0], streams[2]}}

	rec := httptest.NewRecorder()
	GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", ""))

	require.Equal(t, http.StatusOK, rec.Code)
	require.JSONEq(t, `{"activity_id":"00000000-0000-0000-0000-000000000002","climbs":[],"reason":"no_altitude"}`, rec.Body.String())
}

func TestGetActivityClimbs_NoStreams_ReturnsEmptyWithReason(t *testing.T) {
	store := &fakeActivityStreamsStore{activity: streamsTestActivity()}

	rec := httptest.NewRecorder()
	GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", ""))

	require.Equal(t, http.StatusOK, rec.Code)
	body := decodeClimbs(t, rec)
	require.NotNil(t, body.Climbs)
	require.Empty(t, body.Climbs)
	require.Equal(t, gpx.ClimbsReasonNoStreams, body.Reason)
}

func TestGetActivityClimbs_Errors(t *testing.T) {
	t.Run("unauthenticated", func(t *testing.T) {
		rec := httptest.NewRecorder()
		req := streamsRequest(t, http.MethodGet, nil, "123")
		GetActivityClimbs(&fakeActivityStreamsStore{}).ServeHTTP(rec, req)
		require.Equal(t, http.StatusUnauthorized, rec.Code)
	})
	t.Run("invalid id", func(t *testing.T) {
		rec := httptest.NewRecorder()
		GetActivityClimbs(&fakeActivityStreamsStore{}).ServeHTTP(rec, climbsRequest(t, "abc", ""))
		require.Equal(t, http.StatusBadRequest, rec.Code)
	})
	t.Run("not found or other user", func(t *testing.T) {
		rec := httptest.NewRecorder()
		store := &fakeActivityStreamsStore{activityErr: pgx.ErrNoRows}
		GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", ""))
		require.Equal(t, http.StatusNotFound, rec.Code)
	})
	t.Run("streams query fails", func(t *testing.T) {
		rec := httptest.NewRecorder()
		store := &fakeActivityStreamsStore{activity: streamsTestActivity(), streamsErr: errors.New("boom")}
		GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", ""))
		require.Equal(t, http.StatusInternalServerError, rec.Code)
	})
	t.Run("malformed stream", func(t *testing.T) {
		activity := streamsTestActivity()
		rec := httptest.NewRecorder()
		store := &fakeActivityStreamsStore{activity: activity, streams: []sqlc.ActivityStream{
			{ActivityID: activity.ID, StreamType: "altitude", Data: []byte(`{"x":1}`)},
		}}
		GetActivityClimbs(store).ServeHTTP(rec, climbsRequest(t, "123", ""))
		require.Equal(t, http.StatusInternalServerError, rec.Code)
	})
}
