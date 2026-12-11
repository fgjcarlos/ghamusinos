package handlers

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/google/uuid"

	"github.com/fgjcarlos/ghamusinos/internal/pat"
)

// TokenStore is what the personal access token endpoints need.
type TokenStore interface {
	Create(ctx context.Context, user uuid.UUID, req pat.CreateRequest) (pat.NewToken, error)
	List(ctx context.Context, user uuid.UUID) ([]pat.Token, error)
	Revoke(ctx context.Context, user, id uuid.UUID) error
}

// MountTokens registers the personal access token endpoints (ADR 0005,
// issue #372) on the authenticated v1 router. They sit behind the Clerk
// session: a token can neither create nor revoke tokens.
func MountTokens(r chi.Router, s TokenStore) {
	r.Get("/me/tokens", listTokens(s))
	r.Post("/me/tokens", createToken(s))
	r.Delete("/me/tokens/{id}", revokeToken(s))
}

func listTokens(s TokenStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, ok := workoutAuth(w, r)
		if !ok {
			return
		}
		list, err := s.List(r.Context(), user)
		if err != nil {
			slog.ErrorContext(r.Context(), "list tokens", "error", err)
			workoutProblem(w, r, http.StatusInternalServerError, "failed to list tokens")
			return
		}
		writeWorkoutJSON(w, http.StatusOK, map[string]any{"items": list})
	}
}

func createToken(s TokenStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, ok := workoutAuth(w, r)
		if !ok {
			return
		}
		var req pat.CreateRequest
		if err := decodeWorkoutJSON(r, &req); err != nil {
			writeWorkoutDecodeError(w, r, err)
			return
		}
		tok, err := s.Create(r.Context(), user, req)
		var invalid *pat.ValidationError
		switch {
		case errors.As(err, &invalid):
			workoutProblem(w, r, http.StatusUnprocessableEntity, invalid.Message)
			return
		case errors.Is(err, pat.ErrTooMany):
			WriteProblem(w, ProblemDetail{
				Type:     "about:blank",
				Title:    "Conflict",
				Status:   http.StatusConflict,
				Detail:   "Has llegado al máximo de tokens activos. Revoca alguno antes de crear otro.",
				Instance: middleware.GetReqID(r.Context()),
			})
			return
		case err != nil:
			slog.ErrorContext(r.Context(), "create token", "error", err)
			workoutProblem(w, r, http.StatusInternalServerError, "failed to create token")
			return
		}
		// The secret travels once, in this response; nothing may keep it.
		w.Header().Set("Cache-Control", "no-store")
		writeWorkoutJSON(w, http.StatusCreated, tok)
	}
}

func revokeToken(s TokenStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, ok := workoutAuth(w, r)
		if !ok {
			return
		}
		id, err := uuid.Parse(chi.URLParam(r, "id"))
		if err != nil {
			workoutProblem(w, r, http.StatusNotFound, "token not found")
			return
		}
		err = s.Revoke(r.Context(), user, id)
		if errors.Is(err, pat.ErrNotFound) {
			workoutProblem(w, r, http.StatusNotFound, "token not found")
			return
		}
		if err != nil {
			slog.ErrorContext(r.Context(), "revoke token", "error", err)
			workoutProblem(w, r, http.StatusInternalServerError, "failed to revoke token")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
