-- +goose Up
-- Personal access tokens for MCP clients (ADR 0005, issue #372). Only the
-- SHA-256 of the token is stored; the token itself is shown once on creation.
-- scope 'write' includes 'read'.
CREATE TABLE personal_access_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
    token_prefix TEXT NOT NULL,
    token_hash BYTEA NOT NULL UNIQUE,
    scope TEXT NOT NULL CHECK (scope IN ('read', 'write')),
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_personal_access_tokens_user ON personal_access_tokens (user_id, created_at DESC);

-- +goose Down
DROP TABLE personal_access_tokens;
