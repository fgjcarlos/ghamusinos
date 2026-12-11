// McpTokensCard: personal access tokens for MCP clients (ADR 0005, issue
// #372). Lists the user's tokens, creates one (shown once, with a copy
// button and the Claude Code command) and revokes them.

import { useEffect, useId, useState } from 'react';
import { Button, Chip } from '../../ui';
import {
  createToken,
  listTokens,
  revokeToken,
  type AccessToken,
  type NewAccessToken,
  type TokenExpiry,
  type TokenScope,
} from '../../lib/api/tokens';
import { ApiError } from '../../lib/api/types';
import styles from './McpTokensCard.module.css';

const EXPIRY_LABEL: Record<TokenExpiry, string> = {
  '30d': '30 días',
  '90d': '90 días',
  '1y': '1 año',
  never: 'Sin caducidad',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function tokenState(t: AccessToken, now: number): 'active' | 'revoked' | 'expired' {
  if (t.revoked_at) return 'revoked';
  if (t.expires_at && new Date(t.expires_at).getTime() <= now) return 'expired';
  return 'active';
}

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.status >= 400 && err.status < 500) return err.message;
  return fallback;
}

export function mcpEndpoint(): string {
  return `${window.location.origin}/mcp`;
}

export function McpTokensCard() {
  const ids = { name: useId(), scope: useId(), expiry: useId() };
  const [tokens, setTokens] = useState<AccessToken[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState('');
  const [scope, setScope] = useState<TokenScope>('read');
  const [expiry, setExpiry] = useState<TokenExpiry>('90d');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<NewAccessToken | null>(null);
  const [copied, setCopied] = useState<'secret' | 'command' | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listTokens()
      .then((list) => {
        if (!cancelled) setTokens(list);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const tok = await createToken({ name: name.trim(), scope, expires_in: expiry });
      setCreated(tok);
      setCopied(null);
      setName('');
      const { secret: _secret, ...stored } = tok;
      setTokens((prev) => [stored, ...(prev ?? [])]);
    } catch (err) {
      setFormError(errorMessage(err, 'No se pudo crear el token. Inténtalo de nuevo.'));
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    setRowError(null);
    try {
      await revokeToken(id);
      const now = new Date().toISOString();
      setTokens((prev) => (prev ?? []).map((t) => (t.id === id ? { ...t, revoked_at: now } : t)));
      if (created?.id === id) setCreated(null);
    } catch (err) {
      setRowError(errorMessage(err, 'No se pudo revocar el token.'));
    } finally {
      setConfirming(null);
    }
  }

  async function copy(text: string, what: 'secret' | 'command') {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(null);
    }
  }

  const command = created
    ? `claude mcp add --transport http ghamusinos ${mcpEndpoint()} --header "Authorization: Bearer ${created.secret}"`
    : '';
  const now = Date.now();

  return (
    <section className={styles.card} aria-labelledby="mcp-tokens-title">
      <header className={styles.header}>
        <h2 id="mcp-tokens-title" className={styles.title}>
          Acceso para clientes MCP
        </h2>
        <p className={styles.lede}>
          Conecta Claude u otro cliente MCP a tus datos. Cada token da acceso solo a tu cuenta; con
          permiso de lectura puede consultar, con escritura también crear y modificar.
        </p>
        <p className={styles.endpoint}>
          <span className={styles.endpointLabel}>Servidor</span>
          <code data-testid="mcp-endpoint">{mcpEndpoint()}</code>
        </p>
      </header>

      {created && (
        <div className={styles.secretBox} role="status" data-testid="mcp-token-secret">
          <p className={styles.secretWarn}>
            Copia el token ahora: no volverás a verlo. Si lo pierdes, revócalo y crea otro.
          </p>
          <div className={styles.secretRow}>
            <code className={styles.secret}>{created.secret}</code>
            <Button variant="secondary" onClick={() => void copy(created.secret, 'secret')}>
              {copied === 'secret' ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
          <p className={styles.hint}>Para Claude Code:</p>
          <div className={styles.secretRow}>
            <code className={styles.command}>{command}</code>
            <Button variant="secondary" onClick={() => void copy(command, 'command')}>
              {copied === 'command' ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
          <p className={styles.hint}>
            En Claude Desktop o claude.ai, añade un conector personalizado con esta URL y la
            cabecera <code>Authorization: Bearer …</code>.
          </p>
          <div>
            <Button variant="secondary" onClick={() => setCreated(null)}>
              Hecho
            </Button>
          </div>
        </div>
      )}

      <form className={styles.form} onSubmit={(e) => void onCreate(e)} aria-label="Nuevo token">
        <fieldset className={styles.fieldset} disabled={busy}>
          <div className={styles.field}>
            <label htmlFor={ids.name}>Nombre</label>
            <input
              id={ids.name}
              value={name}
              maxLength={100}
              required
              placeholder="Claude Code en el portátil"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor={ids.scope}>Permiso</label>
            <select
              id={ids.scope}
              value={scope}
              onChange={(e) => setScope(e.target.value as TokenScope)}
            >
              <option value="read">Solo lectura</option>
              <option value="write">Lectura y escritura</option>
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor={ids.expiry}>Caducidad</label>
            <select
              id={ids.expiry}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value as TokenExpiry)}
            >
              {(Object.keys(EXPIRY_LABEL) as TokenExpiry[]).map((k) => (
                <option key={k} value={k}>
                  {EXPIRY_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.submit}>
            <Button type="submit" disabled={busy || name.trim() === ''}>
              {busy ? 'Creando…' : 'Crear token'}
            </Button>
          </div>
        </fieldset>
        {formError && (
          <p className={styles.error} role="alert">
            {formError}
          </p>
        )}
      </form>

      {loadError && (
        <p className={styles.error} role="alert">
          No se pudieron cargar los tokens.
        </p>
      )}
      {rowError && (
        <p className={styles.error} role="alert">
          {rowError}
        </p>
      )}
      {tokens && tokens.length === 0 && (
        <p className={styles.empty}>Aún no has creado ningún token.</p>
      )}
      {tokens && tokens.length > 0 && (
        <ul className={styles.list} aria-label="Tokens">
          {tokens.map((t) => {
            const state = tokenState(t, now);
            return (
              <li
                key={t.id}
                className={state === 'active' ? styles.item : `${styles.item} ${styles.inactive}`}
                data-testid="mcp-token"
              >
                <div className={styles.itemMain}>
                  <span className={styles.itemName}>{t.name}</span>
                  <span className={styles.meta}>
                    <code>{t.prefix}…</code>
                    <Chip tone={t.scope === 'write' ? 'accent' : 'neutral'}>
                      {t.scope === 'write' ? 'Escritura' : 'Lectura'}
                    </Chip>
                  </span>
                  <span className={styles.meta}>
                    {state === 'revoked' && `Revocado el ${formatDate(t.revoked_at!)}`}
                    {state === 'expired' && `Caducó el ${formatDate(t.expires_at!)}`}
                    {state === 'active' &&
                      (t.expires_at ? `Caduca el ${formatDate(t.expires_at)}` : 'Sin caducidad')}
                    {' · '}
                    {t.last_used_at ? `Último uso ${formatDate(t.last_used_at)}` : 'Sin usar'}
                  </span>
                </div>
                {state === 'active' &&
                  (confirming === t.id ? (
                    <div className={styles.actions}>
                      <Button variant="destructive" onClick={() => void onRevoke(t.id)}>
                        Revocar ya
                      </Button>
                      <Button variant="secondary" onClick={() => setConfirming(null)}>
                        Cancelar
                      </Button>
                    </div>
                  ) : (
                    <div className={styles.actions}>
                      <Button variant="secondary" onClick={() => setConfirming(t.id)}>
                        Revocar
                      </Button>
                    </div>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
