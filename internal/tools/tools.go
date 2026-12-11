// Package tools is the catalog of operations an agent can run on an athlete's
// data (ADR 0005). It does not know MCP: internal/mcp exposes the catalog over
// MCP, and the coach agent of phase 3.4 will call it in process. Each tool is
// a typed Go function over the domain packages; New derives its JSON Schemas
// and erases the types so every consumer works with JSON in and JSON out.
package tools

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"sort"

	"github.com/google/jsonschema-go/jsonschema"
	"github.com/google/uuid"
)

// Scope is the permission a tool needs. Write includes read.
type Scope string

const (
	ScopeRead  Scope = "read"
	ScopeWrite Scope = "write"
)

// Hints describe a tool's behaviour to clients (MCP tool annotations).
type Hints struct {
	ReadOnly    bool
	Destructive bool
	Idempotent  bool
}

// Def is a tool's static description.
type Def struct {
	Name        string
	Title       string
	Description string
	Scope       Scope
	Hints       Hints
}

// Handler is the typed implementation of a tool, always run for one user.
type Handler[In, Out any] func(ctx context.Context, user uuid.UUID, in In) (Out, error)

// Tool is a tool with its types erased.
type Tool struct {
	Def
	InputSchema  *jsonschema.Schema
	OutputSchema *jsonschema.Schema
	call         func(ctx context.Context, user uuid.UUID, args json.RawMessage) (any, error)
}

// Call runs the tool for user. Invalid arguments and domain refusals come back
// as *UserError, whose message is meant for the caller (and the model behind
// it); any other error is internal and must not be shown.
func (t *Tool) Call(ctx context.Context, user uuid.UUID, args json.RawMessage) (any, error) {
	return t.call(ctx, user, args)
}

// UserError is an error the caller can act on: bad arguments, a validation
// failure, something that does not exist.
type UserError struct{ Message string }

func (e *UserError) Error() string { return e.Message }

// Userf builds a UserError.
func Userf(format string, args ...any) error {
	return &UserError{Message: fmt.Sprintf(format, args...)}
}

var namePattern = regexp.MustCompile(`^[a-z][a-z0-9_]{1,63}$`)

// New builds a Tool from a typed handler. In must be a struct; its JSON
// Schema (and Out's) comes from the json and jsonschema struct tags. It panics
// on a programming error (bad name, schema that cannot be derived), so a
// broken catalog fails at startup and in tests, never at call time.
func New[In, Out any](def Def, h Handler[In, Out]) *Tool {
	if !namePattern.MatchString(def.Name) {
		panic(fmt.Sprintf("tools: invalid name %q", def.Name))
	}
	if def.Scope != ScopeRead && def.Scope != ScopeWrite {
		panic(fmt.Sprintf("tools: %s: invalid scope %q", def.Name, def.Scope))
	}
	if def.Hints.ReadOnly != (def.Scope == ScopeRead) {
		panic(fmt.Sprintf("tools: %s: read scope and ReadOnly hint must agree", def.Name))
	}
	in, err := jsonschema.For[In](nil)
	if err != nil {
		panic(fmt.Sprintf("tools: %s: input schema: %v", def.Name, err))
	}
	if in.Type != "object" {
		panic(fmt.Sprintf("tools: %s: input must be a struct", def.Name))
	}
	// Unknown arguments are an error, not silently ignored: a model that
	// misspells a parameter should hear about it.
	in.AdditionalProperties = &jsonschema.Schema{Not: &jsonschema.Schema{}}
	resolvedIn, err := in.Resolve(nil)
	if err != nil {
		panic(fmt.Sprintf("tools: %s: resolve input schema: %v", def.Name, err))
	}
	out, err := jsonschema.For[Out](nil)
	if err != nil {
		panic(fmt.Sprintf("tools: %s: output schema: %v", def.Name, err))
	}
	return &Tool{
		Def:          def,
		InputSchema:  in,
		OutputSchema: out,
		call: func(ctx context.Context, user uuid.UUID, args json.RawMessage) (any, error) {
			if len(bytes.TrimSpace(args)) == 0 || string(bytes.TrimSpace(args)) == "null" {
				args = json.RawMessage(`{}`)
			}
			var generic any
			if err := json.Unmarshal(args, &generic); err != nil {
				return nil, Userf("Los argumentos no son JSON válido.")
			}
			if err := resolvedIn.Validate(generic); err != nil {
				return nil, Userf("Argumentos no válidos: %v", err)
			}
			var input In
			if err := json.Unmarshal(args, &input); err != nil {
				return nil, Userf("Argumentos no válidos: %v", err)
			}
			return h(ctx, user, input)
		},
	}
}

// Catalog is a set of tools with unique names.
type Catalog struct {
	byName map[string]*Tool
}

// NewCatalog builds a catalog. Duplicate names panic.
func NewCatalog(ts ...*Tool) *Catalog {
	c := &Catalog{byName: make(map[string]*Tool, len(ts))}
	for _, t := range ts {
		if _, dup := c.byName[t.Name]; dup {
			panic(fmt.Sprintf("tools: duplicate tool %q", t.Name))
		}
		c.byName[t.Name] = t
	}
	return c
}

// Tools returns the tools sorted by name.
func (c *Catalog) Tools() []*Tool {
	out := make([]*Tool, 0, len(c.byName))
	for _, t := range c.byName {
		out = append(out, t)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// Get returns a tool by name.
func (c *Catalog) Get(name string) (*Tool, bool) {
	t, ok := c.byName[name]
	return t, ok
}

// IsUserError reports whether err should be shown to the caller.
func IsUserError(err error) (*UserError, bool) {
	var u *UserError
	ok := errors.As(err, &u)
	return u, ok
}
