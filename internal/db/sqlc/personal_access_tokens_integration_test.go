//go:build integration

// Integration tests for personal access tokens (ADR 0005, issue #372),
// through internal/pat on the real queries: what is stored, verification of
// revoked, expired and blocked tokens, and that last_used_at is written at
// most once a minute.
package sqlc_test

import (
	"bytes"
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/db/status"
	"github.com/fgjcarlos/ghamusinos/internal/pat"
)

func TestIntegration_PersonalAccessTokens_Lifecycle(t *testing.T) {
	pool := openTestDB(t)
	q := sqlc.New(pool)
	ctx := context.Background()
	user := createPlannedSessionsUser(t, pool, q, "pat")
	userID := uuid.UUID(user.ID.Bytes)
	store := pat.NewStore(q)

	tok, err := store.Create(ctx, userID, pat.CreateRequest{Name: "Claude Code", Scope: pat.ScopeRead, ExpiresIn: "30d"})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}

	// Only the hash and the display prefix are stored.
	var hash []byte
	var prefix string
	if err := pool.QueryRow(ctx, "SELECT token_hash, token_prefix FROM personal_access_tokens WHERE id = $1", tok.ID).Scan(&hash, &prefix); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(hash, pat.Hash(tok.Secret)) || prefix != tok.Prefix || bytes.Contains(hash, []byte(tok.Secret)) {
		t.Fatalf("stored hash=%x prefix=%q", hash, prefix)
	}

	got, err := store.Verify(ctx, tok.Secret)
	if err != nil || got.UserID != userID || got.Scope != pat.ScopeRead || got.ExpiresAt == nil {
		t.Fatalf("Verify = %+v, %v", got, err)
	}

	// last_used_at is set by the first verification and not rewritten
	// within the minute.
	var first, second pgtype.Timestamptz
	_ = pool.QueryRow(ctx, "SELECT last_used_at FROM personal_access_tokens WHERE id = $1", tok.ID).Scan(&first)
	if _, err := store.Verify(ctx, tok.Secret); err != nil {
		t.Fatal(err)
	}
	_ = pool.QueryRow(ctx, "SELECT last_used_at FROM personal_access_tokens WHERE id = $1", tok.ID).Scan(&second)
	if !first.Valid || !first.Time.Equal(second.Time) {
		t.Fatalf("last_used_at %v then %v", first, second)
	}

	// Expired tokens are refused.
	if _, err := pool.Exec(ctx, "UPDATE personal_access_tokens SET expires_at = now() - interval '1 second' WHERE id = $1", tok.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Verify(ctx, tok.Secret); !errors.Is(err, pat.ErrUnauthorized) {
		t.Fatalf("expired: %v", err)
	}

	// A token of a blocked user is refused.
	never, err := store.Create(ctx, userID, pat.CreateRequest{Name: "Desktop", Scope: pat.ScopeWrite, ExpiresIn: "never"})
	if err != nil || never.ExpiresAt != nil {
		t.Fatalf("never: %+v %v", never, err)
	}
	if _, err := q.UpdateUserInviteStatus(ctx, sqlc.UpdateUserInviteStatusParams{ID: user.ID, InviteStatus: status.InviteStatusBlocked}); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Verify(ctx, never.Secret); !errors.Is(err, pat.ErrUnauthorized) {
		t.Fatalf("blocked user: %v", err)
	}
	if _, err := q.UpdateUserInviteStatus(ctx, sqlc.UpdateUserInviteStatusParams{ID: user.ID, InviteStatus: status.InviteStatusActive}); err != nil {
		t.Fatal(err)
	}
	if v, err := store.Verify(ctx, never.Secret); err != nil || v.Scope != pat.ScopeWrite || v.ExpiresAt != nil {
		t.Fatalf("reactivated: %+v %v", v, err)
	}

	// Revocation takes effect at once and only once; the list keeps it.
	if err := store.Revoke(ctx, userID, never.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Verify(ctx, never.Secret); !errors.Is(err, pat.ErrUnauthorized) {
		t.Fatalf("revoked: %v", err)
	}
	if err := store.Revoke(ctx, userID, never.ID); !errors.Is(err, pat.ErrNotFound) {
		t.Fatalf("double revoke: %v", err)
	}
	list, err := store.List(ctx, userID)
	if err != nil || len(list) != 2 || list[0].ID != never.ID || list[0].RevokedAt == nil {
		t.Fatalf("list = %+v, %v", list, err)
	}

	// Neither token counts as active any more.
	n, err := q.CountActivePersonalAccessTokens(ctx, user.ID)
	if err != nil || n != 0 {
		t.Fatalf("active = %d, %v", n, err)
	}
}

func TestIntegration_PersonalAccessTokens_RejectsInvalidRows(t *testing.T) {
	pool := openTestDB(t)
	q := sqlc.New(pool)
	ctx := context.Background()
	user := createPlannedSessionsUser(t, pool, q, "pat_invalid")

	base := sqlc.CreatePersonalAccessTokenParams{UserID: user.ID, Name: "ok", TokenPrefix: "ghm_abcd", TokenHash: pat.Hash("one"), Scope: "read"}
	if _, err := q.CreatePersonalAccessToken(ctx, base); err != nil {
		t.Fatal(err)
	}
	for name, p := range map[string]sqlc.CreatePersonalAccessTokenParams{
		"duplicate hash": base,
		"blank name":     {UserID: user.ID, Name: "  ", TokenPrefix: "ghm_x", TokenHash: pat.Hash("two"), Scope: "read"},
		"unknown scope":  {UserID: user.ID, Name: "x", TokenPrefix: "ghm_x", TokenHash: pat.Hash("three"), Scope: "admin"},
	} {
		if _, err := q.CreatePersonalAccessToken(ctx, p); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}
