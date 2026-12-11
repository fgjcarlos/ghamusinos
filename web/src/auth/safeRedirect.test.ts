import { describe, expect, it } from 'vitest';
import { safeRedirectPath, signInPath } from './safeRedirect';

describe('safeRedirectPath', () => {
  it('keeps same-origin paths with query and hash', () => {
    expect(safeRedirectPath('/actividades/42?tab=mapa#x')).toBe('/actividades/42?tab=mapa#x');
  });

  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    '/\t\\evil.example',
    'actividades',
  ])('falls back to / for %s', (raw) => {
    expect(safeRedirectPath(raw)).toBe('/');
  });

  it('does not send the user back to the auth pages', () => {
    expect(safeRedirectPath('/entrar')).toBe('/');
    expect(safeRedirectPath('/registro/verify')).toBe('/');
    expect(safeRedirectPath('/entrenos')).toBe('/entrenos');
  });
});

describe('signInPath', () => {
  it('encodes where to come back to', () => {
    expect(signInPath('/carreras/7?x=1')).toBe('/entrar?desde=%2Fcarreras%2F7%3Fx%3D1');
    expect(signInPath('/')).toBe('/entrar');
  });
});
