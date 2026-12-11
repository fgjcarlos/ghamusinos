// Personal access tokens for MCP clients (ADR 0005, issue #372).
// The secret only exists in the creation response; list never has it.

import { apiFetch } from './http';
import { ApiError, type ProblemDetailShape } from './types';

const BASE_URL = '/api/v1/me/tokens';

export type TokenScope = 'read' | 'write';
export type TokenExpiry = '30d' | '90d' | '1y' | 'never';

export interface AccessToken {
  id: string;
  name: string;
  prefix: string;
  scope: TokenScope;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface NewAccessToken extends AccessToken {
  secret: string;
}

async function fail(res: Response): Promise<never> {
  let message = `HTTP ${res.status}`;
  try {
    const body = (await res.json()) as ProblemDetailShape;
    if (typeof body.detail === 'string' && body.detail) message = body.detail;
  } catch {
    // Not JSON: keep the status.
  }
  throw new ApiError(res.status, message);
}

export async function listTokens(): Promise<AccessToken[]> {
  const res = await apiFetch(BASE_URL, { method: 'GET' });
  if (!res.ok) return fail(res);
  const body = (await res.json()) as { items: AccessToken[] };
  return body.items;
}

export async function createToken(input: {
  name: string;
  scope: TokenScope;
  expires_in: TokenExpiry;
}): Promise<NewAccessToken> {
  const res = await apiFetch(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) return fail(res);
  return (await res.json()) as NewAccessToken;
}

export async function revokeToken(id: string): Promise<void> {
  const res = await apiFetch(`${BASE_URL}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) return fail(res);
}
