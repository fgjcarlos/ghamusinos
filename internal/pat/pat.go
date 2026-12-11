// Package pat issues and verifies personal access tokens: the credential
// MCP clients send to /mcp (ADR 0005, issue #372).
//
// A token is "ghm_" followed by 32 random bytes in base62. Only its SHA-256
// is stored: the token has 256 bits of entropy, so a slow hash adds nothing,
// and a database leak does not reveal usable tokens. The token itself is
// returned once, on creation.
package pat

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"math/big"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/db/status"
)

// Prefix marks Ghamusinos tokens, so secret scanners and people recognise them.
const Prefix = "ghm_"

const (
	randomBytes = 32
	// prefixLen is how much of the token is stored in clear to tell tokens
	// apart in the UI ("ghm_" + 4 characters). It reveals 24 bits at most.
	prefixLen = len(Prefix) + 4
	// MaxActive caps the live (not revoked, not expired) tokens per user.
	MaxActive = 20
	maxName   = 100
)

// Scope is what a token may do. Write includes read.
type Scope string

const (
	ScopeRead  Scope = "read"
	ScopeWrite Scope = "write"
)

// Allows reports whether a token with scope s may use something that needs
// the required scope.
func (s Scope) Allows(required Scope) bool {
	return s == required || s == ScopeWrite && required == ScopeRead
}

// Granted lists the scopes a token holds, as OAuth-style strings.
func (s Scope) Granted() []string {
	if s == ScopeWrite {
		return []string{string(ScopeRead), string(ScopeWrite)}
	}
	return []string{string(s)}
}

var (
	// ErrInvalid is a validation error; its message is safe to show.
	ErrInvalid = errors.New("invalid token request")
	// ErrNotFound means the token does not exist or belongs to someone else.
	ErrNotFound = errors.New("token not found")
	// ErrTooMany means the user already has MaxActive live tokens.
	ErrTooMany = errors.New("too many active tokens")
	// ErrUnauthorized covers every reason a presented token is refused:
	// unknown, revoked, expired, or its owner is not active. Callers must not
	// tell them apart in responses.
	ErrUnauthorized = errors.New("invalid or revoked token")
)

// ValidationError carries a message for the person creating the token.
type ValidationError struct{ Message string }

func (e *ValidationError) Error() string { return e.Message }
func (e *ValidationError) Unwrap() error { return ErrInvalid }

// Expiry options offered in the UI. Empty means the default (90 days).
var expiries = map[string]time.Duration{
	"30d":   30 * 24 * time.Hour,
	"90d":   90 * 24 * time.Hour,
	"1y":    365 * 24 * time.Hour,
	"never": 0,
}

// Token is a stored token as shown to its owner. It never holds the secret.
type Token struct {
	ID         uuid.UUID  `json:"id"`
	Name       string     `json:"name"`
	Prefix     string     `json:"prefix"`
	Scope      Scope      `json:"scope"`
	ExpiresAt  *time.Time `json:"expires_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
	RevokedAt  *time.Time `json:"revoked_at"`
	CreatedAt  time.Time  `json:"created_at"`
}

// NewToken is what Create returns: the stored token plus its secret, which
// is never available again.
type NewToken struct {
	Token
	Secret string `json:"secret"`
}

// CreateRequest is the body of a token creation.
type CreateRequest struct {
	Name      string `json:"name"`
	Scope     Scope  `json:"scope"`
	ExpiresIn string `json:"expires_in"`
}

// Verified is the result of a successful verification.
type Verified struct {
	TokenID   uuid.UUID
	UserID    uuid.UUID
	Prefix    string
	Scope     Scope
	ExpiresAt *time.Time
}

// Querier is the slice of sqlc.Querier the store needs.
type Querier interface {
	CreatePersonalAccessToken(context.Context, sqlc.CreatePersonalAccessTokenParams) (sqlc.CreatePersonalAccessTokenRow, error)
	ListPersonalAccessTokens(context.Context, pgtype.UUID) ([]sqlc.ListPersonalAccessTokensRow, error)
	CountActivePersonalAccessTokens(context.Context, pgtype.UUID) (int64, error)
	RevokePersonalAccessToken(context.Context, sqlc.RevokePersonalAccessTokenParams) (int64, error)
	GetPersonalAccessTokenByHash(context.Context, []byte) (sqlc.GetPersonalAccessTokenByHashRow, error)
	TouchPersonalAccessToken(context.Context, pgtype.UUID) error
}

// Store manages personal access tokens.
type Store struct {
	q   Querier
	now func() time.Time
}

// NewStore returns a store backed by q.
func NewStore(q Querier) *Store { return &Store{q: q, now: time.Now} }

// Create issues a new token for user.
func (s *Store) Create(ctx context.Context, user uuid.UUID, req CreateRequest) (NewToken, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" || utf8.RuneCountInString(name) > maxName {
		return NewToken{}, &ValidationError{"El nombre es obligatorio y admite hasta 100 caracteres."}
	}
	if req.Scope != ScopeRead && req.Scope != ScopeWrite {
		return NewToken{}, &ValidationError{"El permiso debe ser «read» o «write»."}
	}
	expiresIn := req.ExpiresIn
	if expiresIn == "" {
		expiresIn = "90d"
	}
	ttl, ok := expiries[expiresIn]
	if !ok {
		return NewToken{}, &ValidationError{"La caducidad debe ser 30d, 90d, 1y o never."}
	}

	active, err := s.q.CountActivePersonalAccessTokens(ctx, dbID(user))
	if err != nil {
		return NewToken{}, err
	}
	if active >= MaxActive {
		return NewToken{}, ErrTooMany
	}

	secret, err := generate()
	if err != nil {
		return NewToken{}, err
	}
	var expires pgtype.Timestamptz
	if ttl > 0 {
		expires = pgtype.Timestamptz{Time: s.now().Add(ttl).UTC(), Valid: true}
	}
	row, err := s.q.CreatePersonalAccessToken(ctx, sqlc.CreatePersonalAccessTokenParams{
		UserID:      dbID(user),
		Name:        name,
		TokenPrefix: secret[:prefixLen],
		TokenHash:   Hash(secret),
		Scope:       string(req.Scope),
		ExpiresAt:   expires,
	})
	if err != nil {
		return NewToken{}, err
	}
	return NewToken{
		Token: Token{
			ID:         row.ID.Bytes,
			Name:       row.Name,
			Prefix:     row.TokenPrefix,
			Scope:      Scope(row.Scope),
			ExpiresAt:  timePtr(row.ExpiresAt),
			LastUsedAt: timePtr(row.LastUsedAt),
			RevokedAt:  timePtr(row.RevokedAt),
			CreatedAt:  row.CreatedAt.Time,
		},
		Secret: secret,
	}, nil
}

// List returns every token of user, newest first, revoked ones included.
func (s *Store) List(ctx context.Context, user uuid.UUID) ([]Token, error) {
	rows, err := s.q.ListPersonalAccessTokens(ctx, dbID(user))
	if err != nil {
		return nil, err
	}
	out := make([]Token, 0, len(rows))
	for _, r := range rows {
		out = append(out, Token{
			ID:         r.ID.Bytes,
			Name:       r.Name,
			Prefix:     r.TokenPrefix,
			Scope:      Scope(r.Scope),
			ExpiresAt:  timePtr(r.ExpiresAt),
			LastUsedAt: timePtr(r.LastUsedAt),
			RevokedAt:  timePtr(r.RevokedAt),
			CreatedAt:  r.CreatedAt.Time,
		})
	}
	return out, nil
}

// Revoke disables a token of user at once. Revoking twice is ErrNotFound.
func (s *Store) Revoke(ctx context.Context, user, id uuid.UUID) error {
	n, err := s.q.RevokePersonalAccessToken(ctx, sqlc.RevokePersonalAccessTokenParams{
		UserID: dbID(user),
		ID:     dbID(id),
	})
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}

// Verify checks a presented token. Any refusal is ErrUnauthorized; other
// errors are infrastructure failures.
func (s *Store) Verify(ctx context.Context, token string) (Verified, error) {
	if !wellFormed(token) {
		return Verified{}, ErrUnauthorized
	}
	row, err := s.q.GetPersonalAccessTokenByHash(ctx, Hash(token))
	if errors.Is(err, pgx.ErrNoRows) {
		return Verified{}, ErrUnauthorized
	}
	if err != nil {
		return Verified{}, err
	}
	if row.RevokedAt.Valid || row.InviteStatus != status.InviteStatusActive {
		return Verified{}, ErrUnauthorized
	}
	if row.ExpiresAt.Valid && !row.ExpiresAt.Time.After(s.now()) {
		return Verified{}, ErrUnauthorized
	}
	// Best effort: a failed touch must not refuse a valid token.
	_ = s.q.TouchPersonalAccessToken(ctx, row.ID)
	return Verified{
		TokenID:   row.ID.Bytes,
		UserID:    row.UserID.Bytes,
		Prefix:    row.TokenPrefix,
		Scope:     Scope(row.Scope),
		ExpiresAt: timePtr(row.ExpiresAt),
	}, nil
}

// Hash is the stored form of a token.
func Hash(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

// generate returns Prefix + base62(32 random bytes), always 43 characters
// after the prefix so tokens have a fixed shape.
func generate() (string, error) {
	b := make([]byte, randomBytes)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	n := new(big.Int).SetBytes(b)
	base := big.NewInt(int64(len(alphabet)))
	mod := new(big.Int)
	out := make([]byte, 0, encodedLen)
	for n.Sign() > 0 {
		n.DivMod(n, base, mod)
		out = append(out, alphabet[mod.Int64()])
	}
	for len(out) < encodedLen {
		out = append(out, alphabet[0])
	}
	return Prefix + string(out), nil
}

// encodedLen is ceil(256 / log2(62)).
const encodedLen = 43

func wellFormed(token string) bool {
	if len(token) != len(Prefix)+encodedLen || !strings.HasPrefix(token, Prefix) {
		return false
	}
	for _, c := range token[len(Prefix):] {
		if !strings.ContainsRune(alphabet, c) {
			return false
		}
	}
	return true
}

func dbID(id uuid.UUID) pgtype.UUID { return pgtype.UUID{Bytes: id, Valid: true} }

func timePtr(t pgtype.Timestamptz) *time.Time {
	if !t.Valid {
		return nil
	}
	v := t.Time.UTC()
	return &v
}
