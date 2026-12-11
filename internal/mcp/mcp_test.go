package mcp

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	sdk "github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/fgjcarlos/ghamusinos/internal/pat"
	"github.com/fgjcarlos/ghamusinos/internal/tools"
)

// fakeVerifier maps token strings to verification results.
type fakeVerifier struct {
	mu     sync.Mutex
	tokens map[string]pat.Verified
	err    error
}

func (f *fakeVerifier) Verify(_ context.Context, token string) (pat.Verified, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.err != nil {
		return pat.Verified{}, f.err
	}
	v, ok := f.tokens[token]
	if !ok {
		return pat.Verified{}, pat.ErrUnauthorized
	}
	return v, nil
}

func (f *fakeVerifier) revoke(token string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.tokens, token)
}

type whoOut struct {
	User string `json:"user"`
}

type noteIn struct {
	Text string `json:"text" jsonschema:"note text"`
}

// testCatalog has a read tool, a write tool and tools that fail both ways.
func testCatalog() *tools.Catalog {
	read := tools.Hints{ReadOnly: true, Idempotent: true}
	return tools.NewCatalog(
		tools.New(tools.Def{Name: "who_am_i", Title: "Quién soy", Description: "caller id", Scope: tools.ScopeRead, Hints: read},
			func(_ context.Context, user uuid.UUID, _ tools.NoArgs) (whoOut, error) {
				return whoOut{User: user.String()}, nil
			}),
		tools.New(tools.Def{Name: "add_note", Description: "writes", Scope: tools.ScopeWrite, Hints: tools.Hints{}},
			func(_ context.Context, _ uuid.UUID, in noteIn) (whoOut, error) {
				return whoOut{User: "saved " + in.Text}, nil
			}),
		tools.New(tools.Def{Name: "refuse", Description: "domain refusal", Scope: tools.ScopeRead, Hints: read},
			func(context.Context, uuid.UUID, tools.NoArgs) (whoOut, error) {
				return whoOut{}, tools.Userf("La carrera no existe.")
			}),
		tools.New(tools.Def{Name: "crash", Description: "internal failure", Scope: tools.ScopeRead, Hints: read},
			func(context.Context, uuid.UUID, tools.NoArgs) (whoOut, error) {
				return whoOut{}, errors.New("pq: connection refused at 10.0.0.3")
			}),
	)
}

const (
	readToken  = "ghm_read"
	writeToken = "ghm_write"
)

type env struct {
	url      string
	verifier *fakeVerifier
	readUser uuid.UUID
	logs     *bytes.Buffer
	now      *time.Time
}

func newEnv(t *testing.T, opts Options) *env {
	t.Helper()
	e := &env{readUser: uuid.New(), logs: &bytes.Buffer{}}
	e.verifier = &fakeVerifier{tokens: map[string]pat.Verified{
		readToken:  {TokenID: uuid.New(), UserID: e.readUser, Prefix: "ghm_r", Scope: pat.ScopeRead},
		writeToken: {TokenID: uuid.New(), UserID: uuid.New(), Prefix: "ghm_w", Scope: pat.ScopeWrite},
	}}
	now := time.Date(2026, 12, 11, 12, 0, 0, 0, time.UTC)
	e.now = &now
	opts.Logger = slog.New(slog.NewJSONHandler(e.logs, nil))
	opts.Now = func() time.Time { return *e.now }
	srv := httptest.NewServer(Handler(testCatalog(), e.verifier, opts))
	t.Cleanup(srv.Close)
	e.url = srv.URL
	return e
}

type bearerTransport struct{ token string }

func (b bearerTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(r.Context())
	r.Header.Set("Authorization", "Bearer "+b.token)
	return http.DefaultTransport.RoundTrip(r)
}

func (e *env) connect(t *testing.T, token string) *sdk.ClientSession {
	t.Helper()
	client := sdk.NewClient(&sdk.Implementation{Name: "test", Version: "1"}, nil)
	session, err := client.Connect(context.Background(), &sdk.StreamableClientTransport{
		Endpoint:   e.url,
		HTTPClient: &http.Client{Transport: bearerTransport{token}},
		MaxRetries: -1,
	}, nil)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(func() { _ = session.Close() })
	return session
}

func call(t *testing.T, s *sdk.ClientSession, name string, args any) *sdk.CallToolResult {
	t.Helper()
	res, err := s.CallTool(context.Background(), &sdk.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		t.Fatalf("call %s: %v", name, err)
	}
	return res
}

func text(r *sdk.CallToolResult) string {
	var b strings.Builder
	for _, c := range r.Content {
		if tc, ok := c.(*sdk.TextContent); ok {
			b.WriteString(tc.Text)
		}
	}
	return b.String()
}

// rawPost sends one JSON-RPC message without the SDK client.
func rawPost(t *testing.T, url, token, host string) *http.Response {
	t.Helper()
	body := `{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}`
	req, _ := http.NewRequestWithContext(context.Background(), http.MethodPost, url, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	req.Header.Set("Mcp-Protocol-Version", "2025-06-18")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if host != "" {
		req.Host = host
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = res.Body.Close() })
	return res
}

func TestListsToolsWithAnnotations(t *testing.T) {
	e := newEnv(t, Options{})
	s := e.connect(t, readToken)
	if got := s.InitializeResult(); got.ServerInfo.Name != "ghamusinos" || got.Instructions == "" {
		t.Fatalf("initialize: %+v", got)
	}
	res, err := s.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	byName := map[string]*sdk.Tool{}
	for _, tool := range res.Tools {
		byName[tool.Name] = tool
	}
	// A read token still sees write tools: it learns why it cannot use
	// them when it tries, instead of guessing why one is missing.
	if len(byName) != 4 || byName["add_note"] == nil {
		t.Fatalf("tools = %v", byName)
	}
	who := byName["who_am_i"]
	if !who.Annotations.ReadOnlyHint || !who.Annotations.IdempotentHint || *who.Annotations.OpenWorldHint || *who.Annotations.DestructiveHint {
		t.Fatalf("read annotations: %+v", who.Annotations)
	}
	if who.OutputSchema == nil || who.Title != "Quién soy" {
		t.Fatalf("who_am_i: %+v", who)
	}
	if byName["add_note"].Annotations.ReadOnlyHint {
		t.Fatal("write tool marked read-only")
	}
}

func TestToolRunsForTheTokenOwner(t *testing.T) {
	e := newEnv(t, Options{})
	res := call(t, e.connect(t, readToken), "who_am_i", nil)
	if res.IsError {
		t.Fatalf("error: %s", text(res))
	}
	var out whoOut
	raw, _ := json.Marshal(res.StructuredContent)
	if err := json.Unmarshal(raw, &out); err != nil || out.User != e.readUser.String() {
		t.Fatalf("structured = %s (%v)", raw, err)
	}
	if !strings.Contains(text(res), e.readUser.String()) {
		t.Fatalf("text content = %q", text(res))
	}
	// The call is logged without arguments or output.
	if !strings.Contains(e.logs.String(), `"tool":"who_am_i"`) || !strings.Contains(e.logs.String(), `"outcome":"ok"`) || !strings.Contains(e.logs.String(), `"token_prefix":"ghm_r"`) {
		t.Fatalf("log = %s", e.logs.String())
	}
}

func TestReadTokenCannotWrite(t *testing.T) {
	e := newEnv(t, Options{})
	res := call(t, e.connect(t, readToken), "add_note", map[string]any{"text": "hola"})
	if !res.IsError || !strings.Contains(text(res), "solo lectura") {
		t.Fatalf("expected scope refusal, got %+v %q", res, text(res))
	}
	if !strings.Contains(e.logs.String(), `"outcome":"denied"`) {
		t.Fatalf("log = %s", e.logs.String())
	}
	ok := call(t, e.connect(t, writeToken), "add_note", map[string]any{"text": "hola"})
	if ok.IsError || !strings.Contains(text(ok), "saved hola") {
		t.Fatalf("write token: %q", text(ok))
	}
	if strings.Contains(e.logs.String(), "hola") {
		t.Fatal("arguments leaked into the log")
	}
}

func TestErrorsReachTheModelWithoutInternals(t *testing.T) {
	e := newEnv(t, Options{})
	s := e.connect(t, readToken)

	refused := call(t, s, "refuse", nil)
	if !refused.IsError || text(refused) != "La carrera no existe." {
		t.Fatalf("user error: %q", text(refused))
	}
	crashed := call(t, s, "crash", nil)
	if !crashed.IsError || strings.Contains(text(crashed), "10.0.0.3") || !strings.Contains(text(crashed), "Error interno") {
		t.Fatalf("internal error leaked: %q", text(crashed))
	}
	bad := call(t, e.connect(t, writeToken), "add_note", map[string]any{"txt": "typo"})
	if !bad.IsError || !strings.Contains(text(bad), "Argumentos no válidos") {
		t.Fatalf("invalid args: %q", text(bad))
	}
}

func TestRejectsMissingUnknownAndRevokedTokens(t *testing.T) {
	e := newEnv(t, Options{})
	for name, token := range map[string]string{"missing": "", "unknown": "ghm_nope"} {
		res := rawPost(t, e.url, token, "")
		if res.StatusCode != http.StatusUnauthorized {
			t.Errorf("%s: status %d", name, res.StatusCode)
		}
		if !strings.HasPrefix(res.Header.Get("WWW-Authenticate"), "Bearer") {
			t.Errorf("%s: WWW-Authenticate = %q", name, res.Header.Get("WWW-Authenticate"))
		}
	}

	if res := rawPost(t, e.url, readToken, ""); res.StatusCode != http.StatusOK {
		t.Fatalf("valid token: %d", res.StatusCode)
	}
	e.verifier.revoke(readToken)
	if res := rawPost(t, e.url, readToken, ""); res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("revoked token: %d", res.StatusCode)
	}
}

func TestVerifierOutageIsNotDisclosed(t *testing.T) {
	e := newEnv(t, Options{})
	e.verifier.err = errors.New("dial tcp 127.0.0.1:5432: connection refused")
	res := rawPost(t, e.url, readToken, "")
	body, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusInternalServerError || strings.Contains(string(body), "5432") {
		t.Fatalf("status %d body %q", res.StatusCode, body)
	}
}

// Behind Caddy or tailscale serve, requests reach 127.0.0.1 with the public
// Host header. The SDK's localhost protection would answer 403.
func TestWorksBehindAReverseProxy(t *testing.T) {
	e := newEnv(t, Options{})
	if res := rawPost(t, e.url, readToken, "ghamusinos.es"); res.StatusCode != http.StatusOK {
		t.Fatalf("status %d behind proxy", res.StatusCode)
	}
}

func TestRateLimitPerToken(t *testing.T) {
	e := newEnv(t, Options{PerMinute: 60, Burst: 3})
	for i := 0; i < 3; i++ {
		if res := rawPost(t, e.url, readToken, ""); res.StatusCode != http.StatusOK {
			t.Fatalf("request %d: %d", i, res.StatusCode)
		}
	}
	res := rawPost(t, e.url, readToken, "")
	if res.StatusCode != http.StatusTooManyRequests || res.Header.Get("Retry-After") != "1" {
		t.Fatalf("expected 429 with Retry-After 1, got %d %q", res.StatusCode, res.Header.Get("Retry-After"))
	}
	// Another token has its own bucket.
	if res := rawPost(t, e.url, writeToken, ""); res.StatusCode != http.StatusOK {
		t.Fatalf("other token limited: %d", res.StatusCode)
	}
	// One second later there is one more call.
	*e.now = e.now.Add(time.Second)
	if res := rawPost(t, e.url, readToken, ""); res.StatusCode != http.StatusOK {
		t.Fatalf("after refill: %d", res.StatusCode)
	}
}

func TestRateLimiterForgetsIdleBuckets(t *testing.T) {
	now := time.Now()
	l := newRateLimiter(60, 5, func() time.Time { return now })
	l.allow("a")
	now = now.Add(11 * time.Minute)
	l.allow("b")
	if _, ok := l.buckets["a"]; ok {
		t.Fatal("idle bucket kept")
	}
}
