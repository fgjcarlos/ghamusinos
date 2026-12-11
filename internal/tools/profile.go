package tools

import (
	"context"

	"github.com/google/uuid"

	"github.com/fgjcarlos/ghamusinos/internal/profile"
)

// ProfileReader is what get_profile needs from the domain.
type ProfileReader interface {
	Get(ctx context.Context, user uuid.UUID) (profile.Profile, error)
}

// NoArgs is the input of tools without parameters.
type NoArgs struct{}

// GetProfile describes the athlete: thresholds, level and time zone.
func GetProfile(p ProfileReader) *Tool {
	return New(Def{
		Name:  "get_profile",
		Title: "Perfil del atleta",
		Description: "Returns the athlete's profile: maximum and threshold heart rate, FTP, " +
			"self-declared level and the IANA time zone in which all their dates are expressed. " +
			"Call it first when an answer depends on heart-rate zones or on what day it is for the athlete.",
		Scope: ScopeRead,
		Hints: Hints{ReadOnly: true, Idempotent: true},
	}, func(ctx context.Context, user uuid.UUID, _ NoArgs) (profile.Profile, error) {
		return p.Get(ctx, user)
	})
}

// Deps are the domain services the catalog is built from.
type Deps struct {
	Profile ProfileReader
}

// Default is the production catalog.
func Default(d Deps) *Catalog {
	return NewCatalog(
		GetProfile(d.Profile),
	)
}
