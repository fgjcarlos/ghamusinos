// McpTokensCard (issue #372): list, create (secret shown once) and revoke
// personal access tokens for MCP clients.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

import { McpTokensCard } from './McpTokensCard';
import { ApiError } from '../../lib/api/types';

vi.mock('../../lib/api/tokens', () => ({
  listTokens: vi.fn(),
  createToken: vi.fn(),
  revokeToken: vi.fn(),
}));

import * as tokensApi from '../../lib/api/tokens';
import type { AccessToken } from '../../lib/api/tokens';

const listTokens = vi.mocked(tokensApi.listTokens);
const createToken = vi.mocked(tokensApi.createToken);
const revokeToken = vi.mocked(tokensApi.revokeToken);

const ACTIVE: AccessToken = {
  id: 't1',
  name: 'Claude Code',
  prefix: 'ghm_AbCd',
  scope: 'read',
  expires_at: '2099-03-01T00:00:00Z',
  last_used_at: null,
  revoked_at: null,
  created_at: '2026-12-01T00:00:00Z',
};

const REVOKED: AccessToken = {
  ...ACTIVE,
  id: 't2',
  name: 'Viejo',
  scope: 'write',
  revoked_at: '2026-12-05T00:00:00Z',
};

describe('McpTokensCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the server URL and lists tokens; only active ones can be revoked', async () => {
    listTokens.mockResolvedValue([ACTIVE, REVOKED]);
    render(<McpTokensCard />);

    expect(screen.getByTestId('mcp-endpoint').textContent).toBe(`${window.location.origin}/mcp`);
    const items = await screen.findAllByTestId('mcp-token');
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText('Claude Code')).toBeTruthy();
    expect(within(items[0]!).getByText('ghm_AbCd…')).toBeTruthy();
    expect(within(items[0]!).getByText('Lectura')).toBeTruthy();
    expect(within(items[0]!).getByRole('button', { name: 'Revocar' })).toBeTruthy();
    expect(within(items[1]!).getByText(/Revocado el/)).toBeTruthy();
    expect(within(items[1]!).queryByRole('button')).toBeNull();
  });

  it('shows an empty state', async () => {
    listTokens.mockResolvedValue([]);
    render(<McpTokensCard />);
    expect(await screen.findByText('Aún no has creado ningún token.')).toBeTruthy();
  });

  it('creates a token and shows its secret once, with the Claude Code command', async () => {
    listTokens.mockResolvedValue([]);
    createToken.mockResolvedValue({
      ...ACTIVE,
      id: 't9',
      name: 'Portátil',
      scope: 'write',
      expires_at: null,
      secret: 'ghm_SECRET123',
    });
    render(<McpTokensCard />);
    await screen.findByText('Aún no has creado ningún token.');

    const submit = screen.getByRole('button', { name: 'Crear token' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: '  Portátil ' } });
    fireEvent.change(screen.getByLabelText('Permiso'), { target: { value: 'write' } });
    fireEvent.change(screen.getByLabelText('Caducidad'), { target: { value: 'never' } });
    fireEvent.click(submit);

    const box = await screen.findByTestId('mcp-token-secret');
    expect(createToken).toHaveBeenCalledWith({
      name: 'Portátil',
      scope: 'write',
      expires_in: 'never',
    });
    expect(within(box).getByText('ghm_SECRET123')).toBeTruthy();
    expect(
      within(box).getByText(
        /claude mcp add --transport http ghamusinos .*\/mcp --header "Authorization: Bearer ghm_SECRET123"/,
      ),
    ).toBeTruthy();

    // The list gains the token without its secret, marked as never expiring.
    const item = screen.getByTestId('mcp-token');
    expect(within(item).getByText('Portátil')).toBeTruthy();
    expect(within(item).getByText(/Sin caducidad/)).toBeTruthy();
    expect(item.textContent).not.toContain('ghm_SECRET123');

    // Dismissing removes the secret for good.
    fireEvent.click(within(box).getByRole('button', { name: 'Hecho' }));
    expect(screen.queryByTestId('mcp-token-secret')).toBeNull();
    expect(document.body.textContent).not.toContain('ghm_SECRET123');
  });

  it('copies the secret to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    listTokens.mockResolvedValue([]);
    createToken.mockResolvedValue({ ...ACTIVE, secret: 'ghm_COPYME' });
    render(<McpTokensCard />);
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear token' }));
    const box = await screen.findByTestId('mcp-token-secret');
    fireEvent.click(within(box).getAllByRole('button', { name: 'Copiar' })[0]!);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('ghm_COPYME'));
    expect(await within(box).findByRole('button', { name: 'Copiado' })).toBeTruthy();
  });

  it('shows the server reason when creation is refused', async () => {
    listTokens.mockResolvedValue([]);
    createToken.mockRejectedValue(new ApiError(409, 'Has llegado al máximo de tokens activos.'));
    render(<McpTokensCard />);
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear token' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Has llegado al máximo de tokens activos.',
    );
    expect(screen.queryByTestId('mcp-token-secret')).toBeNull();
  });

  it('revokes after an explicit confirmation', async () => {
    listTokens.mockResolvedValue([ACTIVE]);
    revokeToken.mockResolvedValue(undefined);
    render(<McpTokensCard />);
    const item = await screen.findByTestId('mcp-token');

    fireEvent.click(within(item).getByRole('button', { name: 'Revocar' }));
    expect(revokeToken).not.toHaveBeenCalled();
    fireEvent.click(within(item).getByRole('button', { name: 'Cancelar' }));
    expect(within(item).getByRole('button', { name: 'Revocar' })).toBeTruthy();

    fireEvent.click(within(item).getByRole('button', { name: 'Revocar' }));
    fireEvent.click(within(item).getByRole('button', { name: 'Revocar ya' }));
    await waitFor(() => expect(revokeToken).toHaveBeenCalledWith('t1'));
    expect(await within(item).findByText(/Revocado el/)).toBeTruthy();
    expect(within(item).queryByRole('button')).toBeNull();
  });

  it('reports a failed load', async () => {
    listTokens.mockRejectedValue(new Error('network'));
    render(<McpTokensCard />);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'No se pudieron cargar los tokens.',
    );
  });
});
