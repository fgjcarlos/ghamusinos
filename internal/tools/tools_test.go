package tools

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/fgjcarlos/ghamusinos/internal/profile"
)

type echoIn struct {
	Text  string `json:"text" jsonschema:"text to echo"`
	Times int    `json:"times,omitempty" jsonschema:"how many times, default 1"`
}

type echoOut struct {
	Result string `json:"result"`
}

func echoTool() *Tool {
	return New(Def{Name: "echo", Description: "echo", Scope: ScopeRead, Hints: Hints{ReadOnly: true}},
		func(_ context.Context, _ uuid.UUID, in echoIn) (echoOut, error) {
			if in.Text == "boom" {
				return echoOut{}, errors.New("database exploded")
			}
			if in.Text == "nope" {
				return echoOut{}, Userf("No existe %q.", in.Text)
			}
			n := in.Times
			if n == 0 {
				n = 1
			}
			return echoOut{Result: strings.Repeat(in.Text, n)}, nil
		})
}

func TestNewDerivesSchemas(t *testing.T) {
	tool := echoTool()
	if tool.InputSchema.Type != "object" || tool.InputSchema.Properties["text"] == nil {
		t.Fatalf("input schema: %+v", tool.InputSchema)
	}
	if got := tool.InputSchema.Properties["text"].Description; got != "text to echo" {
		t.Fatalf("description from jsonschema tag: %q", got)
	}
	if req := tool.InputSchema.Required; len(req) != 1 || req[0] != "text" {
		t.Fatalf("required = %v (omitempty fields are optional)", req)
	}
	if tool.OutputSchema.Properties["result"] == nil {
		t.Fatalf("output schema: %+v", tool.OutputSchema)
	}
}

func TestCallValidatesArguments(t *testing.T) {
	tool := echoTool()
	ctx := context.Background()

	out, err := tool.Call(ctx, uuid.New(), json.RawMessage(`{"text":"ab","times":2}`))
	if err != nil || out.(echoOut).Result != "abab" {
		t.Fatalf("got %v, %v", out, err)
	}

	for name, args := range map[string]string{
		"missing required": `{}`,
		"wrong type":       `{"text": 3}`,
		"unknown argument": `{"text": "a", "txt": "b"}`,
		"not json":         `{"text":`,
		"not an object":    `[1]`,
	} {
		_, err := tool.Call(ctx, uuid.New(), json.RawMessage(args))
		if _, ok := IsUserError(err); !ok {
			t.Errorf("%s: expected UserError, got %v", name, err)
		}
	}
}

func TestCallKeepsInternalAndUserErrorsApart(t *testing.T) {
	tool := echoTool()
	_, err := tool.Call(context.Background(), uuid.New(), json.RawMessage(`{"text":"boom"}`))
	if _, ok := IsUserError(err); ok || err == nil {
		t.Fatalf("internal error must not be a UserError: %v", err)
	}
	_, err = tool.Call(context.Background(), uuid.New(), json.RawMessage(`{"text":"nope"}`))
	if u, ok := IsUserError(err); !ok || u.Message != `No existe "nope".` {
		t.Fatalf("user error: %v", err)
	}
}

func TestNoArgsAcceptsEmptyAndNull(t *testing.T) {
	tool := New(Def{Name: "noargs", Scope: ScopeRead, Hints: Hints{ReadOnly: true}},
		func(context.Context, uuid.UUID, NoArgs) (echoOut, error) { return echoOut{Result: "ok"}, nil })
	for _, args := range []string{``, `null`, `{}`} {
		if _, err := tool.Call(context.Background(), uuid.New(), json.RawMessage(args)); err != nil {
			t.Errorf("%q: %v", args, err)
		}
	}
	if _, err := tool.Call(context.Background(), uuid.New(), json.RawMessage(`{"x":1}`)); err == nil {
		t.Error("unknown argument accepted")
	}
}

func TestNewRejectsProgrammingErrors(t *testing.T) {
	h := func(context.Context, uuid.UUID, NoArgs) (echoOut, error) { return echoOut{}, nil }
	cases := map[string]Def{
		"bad name":           {Name: "Get-Profile", Scope: ScopeRead, Hints: Hints{ReadOnly: true}},
		"bad scope":          {Name: "x_tool", Scope: "admin"},
		"write marked RO":    {Name: "x_tool", Scope: ScopeWrite, Hints: Hints{ReadOnly: true}},
		"read not marked RO": {Name: "x_tool", Scope: ScopeRead},
	}
	for name, def := range cases {
		func() {
			defer func() {
				if recover() == nil {
					t.Errorf("%s: expected panic", name)
				}
			}()
			New(def, h)
		}()
	}
	defer func() {
		if recover() == nil {
			t.Error("duplicate names must panic")
		}
	}()
	NewCatalog(echoTool(), echoTool())
}

type fakeProfile struct{ seen uuid.UUID }

func (f *fakeProfile) Get(_ context.Context, user uuid.UUID) (profile.Profile, error) {
	f.seen = user
	hr := int16(186)
	return profile.Profile{HRMax: &hr, Timezone: "Europe/Madrid"}, nil
}

func TestGetProfileRunsForTheCallingUser(t *testing.T) {
	p := &fakeProfile{}
	c := Default(Deps{Profile: p})
	tool, ok := c.Get("get_profile")
	if !ok || tool.Scope != ScopeRead || !tool.Hints.ReadOnly {
		t.Fatalf("catalog: %+v", tool)
	}
	user := uuid.New()
	out, err := tool.Call(context.Background(), user, nil)
	if err != nil {
		t.Fatal(err)
	}
	if p.seen != user || *out.(profile.Profile).HRMax != 186 {
		t.Fatalf("got %+v for %v", out, p.seen)
	}
	if names := c.Tools(); len(names) != 1 || names[0].Name != "get_profile" {
		t.Fatalf("tools = %v", names)
	}
}
