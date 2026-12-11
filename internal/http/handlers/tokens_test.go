package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/fgjcarlos/ghamusinos/internal/auth"
	"github.com/fgjcarlos/ghamusinos/internal/pat"
)

type fakeTokenStore struct {
	created pat.CreateRequest
	user    uuid.UUID
	err     error
	revoked uuid.UUID
}

func (f *fakeTokenStore) Create(_ context.Context, user uuid.UUID, req pat.CreateRequest) (pat.NewToken, error) {
	f.user, f.created = user, req
	if f.err != nil {
		return pat.NewToken{}, f.err
	}
	return pat.NewToken{Token: pat.Token{ID: uuid.New(), Name: req.Name, Prefix: "ghm_abcd", Scope: req.Scope}, Secret: "ghm_secret"}, nil
}

func (f *fakeTokenStore) List(_ context.Context, user uuid.UUID) ([]pat.Token, error) {
	f.user = user
	return []pat.Token{{ID: uuid.New(), Name: "Claude", Prefix: "ghm_abcd", Scope: pat.ScopeRead}}, nil
}

func (f *fakeTokenStore) Revoke(_ context.Context, user, id uuid.UUID) error {
	f.user, f.revoked = user, id
	return f.err
}

func tokenRouter(s TokenStore) http.Handler {
	r := chi.NewRouter()
	MountTokens(r, s)
	return r
}

func serveTokens(t *testing.T, s TokenStore, user *auth.User, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(context.Background(), method, path, strings.NewReader(body))
	if user != nil {
		req = req.WithContext(auth.WithAuthUser(req.Context(), user))
	}
	rec := httptest.NewRecorder()
	tokenRouter(s).ServeHTTP(rec, req)
	return rec
}

func TestTokensRequireSession(t *testing.T) {
	for _, c := range [][2]string{{"GET", "/me/tokens"}, {"POST", "/me/tokens"}, {"DELETE", "/me/tokens/" + uuid.NewString()}} {
		if rec := serveTokens(t, &fakeTokenStore{}, nil, c[0], c[1], `{}`); rec.Code != http.StatusUnauthorized {
			t.Errorf("%s %s: %d", c[0], c[1], rec.Code)
		}
	}
}

func TestCreateTokenReturnsSecretOnceWithoutCaching(t *testing.T) {
	s := &fakeTokenStore{}
	u := uuid.New()
	rec := serveTokens(t, s, &auth.User{ID: u.String()}, "POST", "/me/tokens", `{"name":"Claude Code","scope":"read","expires_in":"30d"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("secret response may be cached")
	}
	var body map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	if body["secret"] != "ghm_secret" || body["prefix"] != "ghm_abcd" {
		t.Fatalf("body = %v", body)
	}
	if s.user != u || s.created.ExpiresIn != "30d" || s.created.Scope != pat.ScopeRead {
		t.Fatalf("store got %v %+v", s.user, s.created)
	}
}

func TestCreateTokenErrors(t *testing.T) {
	u := &auth.User{ID: uuid.NewString()}
	cases := []struct {
		body string
		err  error
		code int
	}{
		{`{"name":"x","scope":"read","admin":true}`, nil, http.StatusBadRequest},
		{`{"name":`, nil, http.StatusBadRequest},
		{`{"name":"","scope":"read"}`, &pat.ValidationError{Message: "El nombre es obligatorio"}, http.StatusUnprocessableEntity},
		{`{"name":"x","scope":"read"}`, pat.ErrTooMany, http.StatusConflict},
	}
	for _, c := range cases {
		rec := serveTokens(t, &fakeTokenStore{err: c.err}, u, "POST", "/me/tokens", c.body)
		if rec.Code != c.code {
			t.Errorf("%s: %d, want %d (%s)", c.body, rec.Code, c.code, rec.Body)
		}
	}
}

func TestListTokensNeverIncludesSecrets(t *testing.T) {
	rec := serveTokens(t, &fakeTokenStore{}, &auth.User{ID: uuid.NewString()}, "GET", "/me/tokens", "")
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"items"`) || strings.Contains(rec.Body.String(), "secret") || strings.Contains(rec.Body.String(), "hash") {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
}

func TestRevokeToken(t *testing.T) {
	u := &auth.User{ID: uuid.NewString()}
	id := uuid.New()
	s := &fakeTokenStore{}
	if rec := serveTokens(t, s, u, "DELETE", "/me/tokens/"+id.String(), ""); rec.Code != http.StatusNoContent || s.revoked != id {
		t.Fatalf("revoke: %d", rec.Code)
	}
	if rec := serveTokens(t, &fakeTokenStore{err: pat.ErrNotFound}, u, "DELETE", "/me/tokens/"+id.String(), ""); rec.Code != http.StatusNotFound {
		t.Fatalf("missing: %d", rec.Code)
	}
	if rec := serveTokens(t, s, u, "DELETE", "/me/tokens/not-a-uuid", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("bad id: %d", rec.Code)
	}
}
