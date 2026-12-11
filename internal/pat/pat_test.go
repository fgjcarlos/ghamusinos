package pat

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/db/status"
)

// fakeQ keeps tokens in memory, mirroring the SQL semantics the store relies on.
type fakeQ struct {
	rows    []sqlc.PersonalAccessToken
	users   map[uuid.UUID]status.InviteStatus
	touched int
	failGet error
}

func newFake() *fakeQ { return &fakeQ{users: map[uuid.UUID]status.InviteStatus{}} }

func (f *fakeQ) CreatePersonalAccessToken(_ context.Context, p sqlc.CreatePersonalAccessTokenParams) (sqlc.CreatePersonalAccessTokenRow, error) {
	row := sqlc.PersonalAccessToken{
		ID: pgtype.UUID{Bytes: uuid.New(), Valid: true}, UserID: p.UserID, Name: p.Name,
		TokenPrefix: p.TokenPrefix, TokenHash: p.TokenHash, Scope: p.Scope, ExpiresAt: p.ExpiresAt,
		CreatedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
	}
	f.rows = append(f.rows, row)
	return sqlc.CreatePersonalAccessTokenRow{
		ID: row.ID, UserID: row.UserID, Name: row.Name, TokenPrefix: row.TokenPrefix,
		Scope: row.Scope, ExpiresAt: row.ExpiresAt, CreatedAt: row.CreatedAt,
	}, nil
}

func (f *fakeQ) ListPersonalAccessTokens(_ context.Context, user pgtype.UUID) ([]sqlc.ListPersonalAccessTokensRow, error) {
	var out []sqlc.ListPersonalAccessTokensRow
	for _, r := range f.rows {
		if r.UserID == user {
			out = append(out, sqlc.ListPersonalAccessTokensRow{
				ID: r.ID, UserID: r.UserID, Name: r.Name, TokenPrefix: r.TokenPrefix, Scope: r.Scope,
				ExpiresAt: r.ExpiresAt, LastUsedAt: r.LastUsedAt, RevokedAt: r.RevokedAt, CreatedAt: r.CreatedAt,
			})
		}
	}
	return out, nil
}

func (f *fakeQ) CountActivePersonalAccessTokens(_ context.Context, user pgtype.UUID) (int64, error) {
	var n int64
	for _, r := range f.rows {
		if r.UserID == user && !r.RevokedAt.Valid && (!r.ExpiresAt.Valid || r.ExpiresAt.Time.After(time.Now())) {
			n++
		}
	}
	return n, nil
}

func (f *fakeQ) RevokePersonalAccessToken(_ context.Context, p sqlc.RevokePersonalAccessTokenParams) (int64, error) {
	for i, r := range f.rows {
		if r.UserID == p.UserID && r.ID == p.ID && !r.RevokedAt.Valid {
			f.rows[i].RevokedAt = pgtype.Timestamptz{Time: time.Now(), Valid: true}
			return 1, nil
		}
	}
	return 0, nil
}

func (f *fakeQ) GetPersonalAccessTokenByHash(_ context.Context, hash []byte) (sqlc.GetPersonalAccessTokenByHashRow, error) {
	if f.failGet != nil {
		return sqlc.GetPersonalAccessTokenByHashRow{}, f.failGet
	}
	for _, r := range f.rows {
		if bytes.Equal(r.TokenHash, hash) {
			return sqlc.GetPersonalAccessTokenByHashRow{
				ID: r.ID, UserID: r.UserID, TokenPrefix: r.TokenPrefix, Scope: r.Scope,
				ExpiresAt: r.ExpiresAt, RevokedAt: r.RevokedAt, InviteStatus: f.users[r.UserID.Bytes],
			}, nil
		}
	}
	return sqlc.GetPersonalAccessTokenByHashRow{}, pgx.ErrNoRows
}

func (f *fakeQ) TouchPersonalAccessToken(context.Context, pgtype.UUID) error {
	f.touched++
	return nil
}

func activeUser(f *fakeQ) uuid.UUID {
	u := uuid.New()
	f.users[u] = status.InviteStatusActive
	return u
}

func TestCreateReturnsSecretOnceAndStoresOnlyItsHash(t *testing.T) {
	f := newFake()
	s := NewStore(f)
	u := activeUser(f)

	got, err := s.Create(context.Background(), u, CreateRequest{Name: "  Claude Code  ", Scope: ScopeRead})
	if err != nil {
		t.Fatal(err)
	}
	if !wellFormed(got.Secret) {
		t.Fatalf("malformed secret %q", got.Secret)
	}
	if got.Name != "Claude Code" || got.Prefix != got.Secret[:prefixLen] || got.Scope != ScopeRead {
		t.Fatalf("unexpected token %+v", got.Token)
	}
	if !bytes.Equal(f.rows[0].TokenHash, Hash(got.Secret)) {
		t.Fatal("stored hash does not match the secret")
	}
	if bytes.Contains(f.rows[0].TokenHash, []byte(got.Secret)) {
		t.Fatal("secret stored in clear")
	}
	// Default expiry: 90 days.
	if got.ExpiresAt == nil || time.Until(*got.ExpiresAt) < 89*24*time.Hour {
		t.Fatalf("expected ~90 day expiry, got %v", got.ExpiresAt)
	}
	list, _ := s.List(context.Background(), u)
	if len(list) != 1 || list[0].ID != got.ID {
		t.Fatalf("list = %+v", list)
	}
}

func TestCreateExpiryOptions(t *testing.T) {
	f := newFake()
	s := NewStore(f)
	u := activeUser(f)
	never, err := s.Create(context.Background(), u, CreateRequest{Name: "a", Scope: ScopeWrite, ExpiresIn: "never"})
	if err != nil || never.ExpiresAt != nil {
		t.Fatalf("never: %v %v", never.ExpiresAt, err)
	}
	year, err := s.Create(context.Background(), u, CreateRequest{Name: "b", Scope: ScopeRead, ExpiresIn: "1y"})
	if err != nil || time.Until(*year.ExpiresAt) < 364*24*time.Hour {
		t.Fatalf("1y: %v %v", year.ExpiresAt, err)
	}
}

func TestCreateValidation(t *testing.T) {
	s := NewStore(newFake())
	for _, req := range []CreateRequest{
		{Name: "", Scope: ScopeRead},
		{Name: "   ", Scope: ScopeRead},
		{Name: strings.Repeat("x", 101), Scope: ScopeRead},
		{Name: "ok", Scope: "admin"},
		{Name: "ok", Scope: ScopeRead, ExpiresIn: "7d"},
	} {
		_, err := s.Create(context.Background(), uuid.New(), req)
		var v *ValidationError
		if !errors.As(err, &v) || !errors.Is(err, ErrInvalid) || v.Message == "" {
			t.Errorf("%+v: expected validation error, got %v", req, err)
		}
	}
}

func TestCreateCapsActiveTokens(t *testing.T) {
	f := newFake()
	s := NewStore(f)
	u := activeUser(f)
	for i := 0; i < MaxActive; i++ {
		if _, err := s.Create(context.Background(), u, CreateRequest{Name: "t", Scope: ScopeRead}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.Create(context.Background(), u, CreateRequest{Name: "t", Scope: ScopeRead}); !errors.Is(err, ErrTooMany) {
		t.Fatalf("expected ErrTooMany, got %v", err)
	}
	// Revoking one frees a slot.
	if err := s.Revoke(context.Background(), u, f.rows[0].ID.Bytes); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Create(context.Background(), u, CreateRequest{Name: "t", Scope: ScopeRead}); err != nil {
		t.Fatalf("after revoke: %v", err)
	}
}

func TestVerify(t *testing.T) {
	f := newFake()
	s := NewStore(f)
	u := activeUser(f)
	ctx := context.Background()
	tok, err := s.Create(ctx, u, CreateRequest{Name: "c", Scope: ScopeWrite})
	if err != nil {
		t.Fatal(err)
	}

	got, err := s.Verify(ctx, tok.Secret)
	if err != nil {
		t.Fatal(err)
	}
	if got.UserID != u || got.TokenID != tok.ID || got.Scope != ScopeWrite || got.Prefix != tok.Prefix {
		t.Fatalf("verified = %+v", got)
	}
	if f.touched != 1 {
		t.Fatalf("expected last_used_at touch, got %d", f.touched)
	}

	// Unknown, malformed and tampered tokens.
	other, _ := generate()
	for _, bad := range []string{"", "ghm_", "Bearer " + tok.Secret, tok.Secret + "x", strings.Replace(tok.Secret, "ghm_", "ghx_", 1), other, tok.Secret[:len(tok.Secret)-1] + "!"} {
		if _, err := s.Verify(ctx, bad); !errors.Is(err, ErrUnauthorized) {
			t.Errorf("%q: expected ErrUnauthorized, got %v", bad, err)
		}
	}

	// Blocked owner.
	f.users[u] = status.InviteStatusBlocked
	if _, err := s.Verify(ctx, tok.Secret); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("blocked user: %v", err)
	}
	f.users[u] = status.InviteStatusActive

	// Expired.
	s.now = func() time.Time { return time.Now().Add(91 * 24 * time.Hour) }
	if _, err := s.Verify(ctx, tok.Secret); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("expired: %v", err)
	}
	s.now = time.Now

	// Revoked, and revoking again is not found.
	if err := s.Revoke(ctx, u, tok.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Verify(ctx, tok.Secret); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("revoked: %v", err)
	}
	if err := s.Revoke(ctx, u, tok.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("double revoke: %v", err)
	}
}

func TestVerifyDatabaseErrorIsNotUnauthorized(t *testing.T) {
	f := newFake()
	f.failGet = errors.New("db down")
	tok, _ := generate()
	if _, err := NewStore(f).Verify(context.Background(), tok); err == nil || errors.Is(err, ErrUnauthorized) {
		t.Fatalf("expected infrastructure error, got %v", err)
	}
}

func TestRevokeOnlyOwnTokens(t *testing.T) {
	f := newFake()
	s := NewStore(f)
	owner, stranger := activeUser(f), activeUser(f)
	tok, _ := s.Create(context.Background(), owner, CreateRequest{Name: "c", Scope: ScopeRead})
	if err := s.Revoke(context.Background(), stranger, tok.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("stranger revoke: %v", err)
	}
	if _, err := s.Verify(context.Background(), tok.Secret); err != nil {
		t.Fatalf("token must still work: %v", err)
	}
	if list, _ := s.List(context.Background(), stranger); len(list) != 0 {
		t.Fatalf("stranger sees %d tokens", len(list))
	}
}

func TestScope(t *testing.T) {
	if !ScopeWrite.Allows(ScopeRead) || !ScopeWrite.Allows(ScopeWrite) || !ScopeRead.Allows(ScopeRead) || ScopeRead.Allows(ScopeWrite) {
		t.Fatal("scope inclusion is wrong")
	}
	if got := ScopeWrite.Granted(); len(got) != 2 {
		t.Fatalf("write granted %v", got)
	}
}

func TestGenerateShapeAndUniqueness(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 200; i++ {
		tok, err := generate()
		if err != nil || !wellFormed(tok) || seen[tok] {
			t.Fatalf("bad token %q (%v)", tok, err)
		}
		seen[tok] = true
	}
}
