// Package mcp exposes the tool catalog (internal/tools) as an MCP server over
// Streamable HTTP, authenticated with personal access tokens (ADR 0005,
// issue #372).
//
// The server is stateless: every POST carries its own bearer token, there is
// no Mcp-Session-Id, and a restart does not break clients. One *mcp.Server is
// built at startup; the user is resolved on every request from the token.
package mcp

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/modelcontextprotocol/go-sdk/auth"
	sdk "github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/fgjcarlos/ghamusinos/internal/pat"
	"github.com/fgjcarlos/ghamusinos/internal/tools"
)

// Verifier checks a presented token (implemented by *pat.Store).
type Verifier interface {
	Verify(ctx context.Context, token string) (pat.Verified, error)
}

// Options tune the handler. Zero values take the defaults.
type Options struct {
	// Version is reported to clients in the initialize handshake.
	Version string
	// Rate limit per token: sustained calls per minute and burst.
	PerMinute int
	Burst     int
	Logger    *slog.Logger
	// Now is the clock for the rate limiter (tests).
	Now func() time.Time
}

const instructions = `Ghamusinos holds one trail runner's training data: activities, ` +
	`training load, races, planned sessions and GPX routes. Every tool acts on the ` +
	`athlete who owns the access token. Dates are ISO 8601 in the athlete's time zone ` +
	`(see get_profile); distances are metres and durations seconds unless a field name ` +
	`says otherwise.`

// Handler returns the http.Handler to mount at /mcp.
func Handler(catalog *tools.Catalog, verifier Verifier, opts Options) http.Handler {
	if opts.Version == "" {
		opts.Version = "dev"
	}
	if opts.PerMinute <= 0 {
		opts.PerMinute = 60
	}
	if opts.Burst <= 0 {
		opts.Burst = 20
	}
	if opts.Logger == nil {
		opts.Logger = slog.Default()
	}
	if opts.Now == nil {
		opts.Now = time.Now
	}

	server := NewServer(catalog, opts)
	streamable := sdk.NewStreamableHTTPHandler(
		func(*http.Request) *sdk.Server { return server },
		&sdk.StreamableHTTPOptions{
			Stateless:    true,
			JSONResponse: true,
			// The SDK refuses requests that reach localhost with a foreign Host
			// header, a DNS-rebinding defence for unauthenticated local servers.
			// Behind Caddy or tailscale serve every request looks like that, and
			// /mcp authenticates every request, which is what that defence
			// stands in for (ADR 0005).
			DisableLocalhostProtection: true,
			Logger:                     opts.Logger,
		},
	)
	limiter := newRateLimiter(opts.PerMinute, opts.Burst, opts.Now)
	bearer := auth.RequireBearerToken(verifyFunc(verifier, opts.Logger), &auth.RequireBearerTokenOptions{
		// Tokens created with "never" have no expiration; the verifier still
		// rejects expired ones.
		AllowMissingExpiration: true,
	})
	return requireAuthorization(bearer(limiter.middleware(streamable)))
}

// requireAuthorization answers requests without credentials with the
// challenge RFC 6750 asks for. The SDK's middleware only adds
// WWW-Authenticate when it has parameters to put in it.
func requireAuthorization(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if fields := strings.Fields(r.Header.Get("Authorization")); len(fields) != 2 || !strings.EqualFold(fields[0], "bearer") {
			w.Header().Set("WWW-Authenticate", `Bearer realm="ghamusinos"`)
			http.Error(w, "missing bearer token", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// NewServer registers every tool of the catalog on an MCP server.
func NewServer(catalog *tools.Catalog, opts Options) *sdk.Server {
	if opts.Logger == nil {
		opts.Logger = slog.Default()
	}
	server := sdk.NewServer(&sdk.Implementation{
		Name:    "ghamusinos",
		Title:   "Ghamusinos",
		Version: opts.Version,
	}, &sdk.ServerOptions{Instructions: instructions, Logger: opts.Logger})
	for _, t := range catalog.Tools() {
		server.AddTool(sdkTool(t), toolHandler(t, opts.Logger))
	}
	return server
}

func sdkTool(t *tools.Tool) *sdk.Tool {
	openWorld := false
	destructive := t.Hints.Destructive
	return &sdk.Tool{
		Name:         t.Name,
		Title:        t.Title,
		Description:  t.Description,
		InputSchema:  t.InputSchema,
		OutputSchema: t.OutputSchema,
		Annotations: &sdk.ToolAnnotations{
			Title:           t.Title,
			ReadOnlyHint:    t.Hints.ReadOnly,
			DestructiveHint: &destructive,
			IdempotentHint:  t.Hints.Idempotent,
			OpenWorldHint:   &openWorld,
		},
	}
}

// Caller is who is calling, as resolved by the bearer middleware.
type Caller struct {
	UserID  uuid.UUID
	TokenID string
	Prefix  string
	Scope   pat.Scope
}

func callerFrom(ti *auth.TokenInfo) (Caller, bool) {
	if ti == nil {
		return Caller{}, false
	}
	user, err := uuid.Parse(ti.UserID)
	if err != nil {
		return Caller{}, false
	}
	c := Caller{UserID: user, Scope: pat.ScopeRead}
	for _, s := range ti.Scopes {
		if s == string(pat.ScopeWrite) {
			c.Scope = pat.ScopeWrite
		}
	}
	c.TokenID, _ = ti.Extra["token_id"].(string)
	c.Prefix, _ = ti.Extra["prefix"].(string)
	return c, true
}

func toolHandler(t *tools.Tool, log *slog.Logger) sdk.ToolHandler {
	return func(ctx context.Context, req *sdk.CallToolRequest) (*sdk.CallToolResult, error) {
		start := time.Now()
		var ti *auth.TokenInfo
		if req.Extra != nil {
			ti = req.Extra.TokenInfo
		}
		caller, ok := callerFrom(ti)
		if !ok {
			// Unreachable behind the bearer middleware; refuse rather than
			// run a tool for nobody.
			return nil, errors.New("unauthenticated tool call")
		}
		outcome := "ok"
		defer func() {
			log.InfoContext(ctx, "mcp tool call",
				"tool", t.Name,
				"user_id", caller.UserID.String(),
				"token_prefix", caller.Prefix,
				"outcome", outcome,
				"duration_ms", time.Since(start).Milliseconds(),
			)
		}()

		if !caller.Scope.Allows(pat.Scope(t.Scope)) {
			outcome = "denied"
			return errorResult(fmt.Sprintf(
				"El token es de solo lectura y %s modifica datos. Crea en Ghamusinos (Perfil → Acceso MCP) un token con permiso de escritura.",
				t.Name)), nil
		}

		out, err := t.Call(ctx, caller.UserID, req.Params.Arguments)
		if err != nil {
			if u, isUser := tools.IsUserError(err); isUser {
				outcome = "user_error"
				return errorResult(u.Message), nil
			}
			outcome = "error"
			log.ErrorContext(ctx, "mcp tool failed", "tool", t.Name, "user_id", caller.UserID.String(), "error", err)
			return errorResult("Error interno de Ghamusinos. Inténtalo de nuevo más tarde."), nil
		}
		text, err := json.Marshal(out)
		if err != nil {
			outcome = "error"
			return nil, fmt.Errorf("encode %s result: %w", t.Name, err)
		}
		return &sdk.CallToolResult{
			Content:           []sdk.Content{&sdk.TextContent{Text: string(text)}},
			StructuredContent: json.RawMessage(text),
		}, nil
	}
}

func errorResult(msg string) *sdk.CallToolResult {
	return &sdk.CallToolResult{Content: []sdk.Content{&sdk.TextContent{Text: msg}}, IsError: true}
}

// verifyFunc adapts the PAT store to the SDK's bearer middleware. Its error
// text reaches the client, so it never says why a token was refused.
func verifyFunc(v Verifier, log *slog.Logger) auth.TokenVerifier {
	return func(ctx context.Context, token string, _ *http.Request) (*auth.TokenInfo, error) {
		got, err := v.Verify(ctx, token)
		if errors.Is(err, pat.ErrUnauthorized) {
			return nil, fmt.Errorf("%w: invalid or revoked token", auth.ErrInvalidToken)
		}
		if err != nil {
			log.ErrorContext(ctx, "mcp token verification failed", "error", err)
			return nil, errors.New("token verification unavailable")
		}
		info := &auth.TokenInfo{
			UserID: got.UserID.String(),
			Scopes: got.Scope.Granted(),
			Extra: map[string]any{
				"token_id": got.TokenID.String(),
				"prefix":   got.Prefix,
			},
		}
		if got.ExpiresAt != nil {
			info.Expiration = *got.ExpiresAt
		}
		return info, nil
	}
}
