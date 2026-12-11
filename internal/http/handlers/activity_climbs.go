package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5/middleware"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/fgjcarlos/ghamusinos/internal/auth"
	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/gpx"
)

type activityClimbsResponse struct {
	ActivityID string              `json:"activity_id"`
	Climbs     []gpx.ActivityClimb `json:"climbs"`
	Reason     string              `json:"reason,omitempty"`
}

// GetActivityClimbs serves GET /api/v1/activities/{id}/climbs (issue #365).
//
// It returns the climbs with the most D+ of one activity, ordered by D+
// descending. `?limit=` defaults to 3 and accepts 1–10. Climbs are computed
// on demand from the stored streams with the same detector as the GPX lab;
// the computation is linear in the number of samples, so no cache is kept.
//
// An activity that cannot yield climbs (no streams, no altitude, flat) is not
// an error: the response is 200 with `climbs: []` and a stable `reason`
// (`streams_unavailable`, `no_altitude`, `no_climbs`).
func GetActivityClimbs(store ActivityStreamsStore) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requestID := middleware.GetReqID(r.Context())
		user := auth.AuthUser(r.Context())
		if user == nil {
			WriteProblem(w, NewUnauthorized("not authenticated", requestID))
			return
		}

		externalID, ok := parseActivityExternalID(w, r, requestID)
		if !ok {
			return
		}

		limit := gpx.DefaultActivityClimbsLimit
		if raw := r.URL.Query().Get("limit"); raw != "" {
			parsed, err := strconv.Atoi(raw)
			if err != nil || parsed < 1 || parsed > gpx.MaxActivityClimbsLimit {
				WriteProblem(w, NewBadRequest("limit must be an integer between 1 and 10", requestID))
				return
			}
			limit = parsed
		}

		activity, err := store.GetActivityByExternalID(r.Context(), sqlc.GetActivityByExternalIDParams{
			UserID:         parseUserID(user.ID),
			ExternalSource: "strava",
			ExternalID:     externalID,
		})
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				WriteProblem(w, NewNotFound("activity not found", requestID))
				return
			}
			WriteProblem(w, NewInternalError("failed to fetch activity", requestID))
			return
		}

		rows, err := store.GetActivityStreams(r.Context(), activity.ID)
		if err != nil {
			WriteProblem(w, NewInternalError("failed to fetch activity streams", requestID))
			return
		}
		raw := make(map[string]json.RawMessage, len(rows))
		for _, row := range rows {
			raw[row.StreamType] = json.RawMessage(row.Data)
		}

		streams, err := gpx.ParseActivityStreams(raw)
		if err != nil {
			WriteProblem(w, NewInternalError("failed to decode activity streams", requestID))
			return
		}
		result, err := gpx.TopActivityClimbs(streams, activity.StartedAt.Time.UTC(), limit)
		if err != nil {
			WriteProblem(w, NewInternalError("failed to compute activity climbs", requestID))
			return
		}

		resp := activityClimbsResponse{
			ActivityID: uuid.UUID(activity.ID.Bytes).String(),
			Climbs:     result.Climbs,
			Reason:     result.Reason,
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		//nolint:errcheck
		json.NewEncoder(w).Encode(resp)
	})
}
