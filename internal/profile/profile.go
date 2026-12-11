// Package profile reads the athlete's profile: physiological thresholds and
// preferences. It is the single implementation shared by the HTTP API
// (GET /api/v1/me/preferences) and the MCP tool get_profile (ADR 0005).
package profile

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
)

// Profile is the athlete's profile. Unset thresholds are nil.
type Profile struct {
	HRMax     *int16  `json:"hr_max" jsonschema:"maximum heart rate in bpm, null if unknown"`
	LTHR      *int16  `json:"lthr" jsonschema:"lactate threshold heart rate in bpm, null if unknown"`
	FTP       *int16  `json:"ftp" jsonschema:"functional threshold power in watts, null if unknown"`
	Level     *string `json:"level" jsonschema:"self-declared level: beginner, intermediate or advanced; null if unset"`
	Timezone  string  `json:"timezone" jsonschema:"IANA time zone used for every date of this athlete"`
	AIEnabled bool    `json:"ai_enabled" jsonschema:"whether the athlete allowed server-side AI analyses"`
}

// Querier is the slice of sqlc.Querier this package needs.
type Querier interface {
	GetUserPreferencesByID(context.Context, pgtype.UUID) (sqlc.GetUserPreferencesByIDRow, error)
}

// Store reads profiles.
type Store struct{ q Querier }

// NewStore returns a store backed by q.
func NewStore(q Querier) *Store { return &Store{q: q} }

// Get returns the profile of user.
func (s *Store) Get(ctx context.Context, user uuid.UUID) (Profile, error) {
	row, err := s.q.GetUserPreferencesByID(ctx, pgtype.UUID{Bytes: user, Valid: true})
	if err != nil {
		return Profile{}, err
	}
	return Profile{
		HRMax:     int2(row.HrMax),
		LTHR:      int2(row.Lthr),
		FTP:       int2(row.Ftp),
		Level:     text(row.Level),
		Timezone:  row.Timezone,
		AIEnabled: row.AiEnabled,
	}, nil
}

func int2(v pgtype.Int2) *int16 {
	if !v.Valid {
		return nil
	}
	return &v.Int16
}

func text(v pgtype.Text) *string {
	if !v.Valid {
		return nil
	}
	return &v.String
}
