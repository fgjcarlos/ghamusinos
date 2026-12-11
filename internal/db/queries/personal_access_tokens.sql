-- name: CreatePersonalAccessToken :one
INSERT INTO personal_access_tokens (user_id, name, token_prefix, token_hash, scope, expires_at)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING id, user_id, name, token_prefix, scope, expires_at, last_used_at, revoked_at, created_at;

-- name: ListPersonalAccessTokens :many
SELECT id, user_id, name, token_prefix, scope, expires_at, last_used_at, revoked_at, created_at
FROM personal_access_tokens
WHERE user_id = $1
ORDER BY created_at DESC, id;

-- name: CountActivePersonalAccessTokens :one
SELECT count(*) FROM personal_access_tokens
WHERE user_id = $1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now());

-- name: RevokePersonalAccessToken :execrows
UPDATE personal_access_tokens SET revoked_at = now()
WHERE user_id = $1 AND id = $2 AND revoked_at IS NULL;

-- name: GetPersonalAccessTokenByHash :one
-- Verification lookup: the token and the state of its owner in one query.
SELECT t.id, t.user_id, t.token_prefix, t.scope, t.expires_at, t.revoked_at, u.invite_status
FROM personal_access_tokens t
JOIN users u ON u.id = t.user_id
WHERE t.token_hash = $1;

-- name: TouchPersonalAccessToken :exec
-- At most one write per minute per token.
UPDATE personal_access_tokens SET last_used_at = now()
WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute');
