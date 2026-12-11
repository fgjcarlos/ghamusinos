import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BottomNav } from './BottomNav';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<BottomNav />} />
      </Routes>
    </MemoryRouter>,
  );
}

// jsdom evaluates no media queries: the bar keeps its desktop
// display:none, so queries include hidden elements.
const sheet = () => document.querySelector('dialog') as HTMLDialogElement;

describe('BottomNav', () => {
  it('shows four direct sections plus "Más"', () => {
    renderAt('/hoy');
    const nav = screen.getByTestId('bottom-nav');
    expect(nav).toHaveAttribute('aria-label', 'Principal (móvil)');
    expect(
      within(nav)
        .getAllByRole('link', { hidden: true })
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/hoy', '/actividades', '/calendario', '/carreras']);
    expect(within(nav).getByRole('button', { name: 'Más', hidden: true })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('marks nested routes of a section as current', () => {
    renderAt('/carreras/7');
    expect(screen.getByRole('link', { name: 'Carreras', hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('opens the sheet with the other sections and closes it', () => {
    renderAt('/hoy');
    fireEvent.click(screen.getByRole('button', { name: 'Más', hidden: true }));
    expect(sheet().open).toBe(true);
    expect(screen.getByRole('button', { name: 'Más', hidden: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(
      [...sheet().querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]),
    ).toEqual([
      ['Laboratorio', '/rutas'],
      ['Entrenos', '/entrenos'],
      ['Rendimiento', '/dashboard'],
      ['Reportes', '/reportes'],
      ['Perfil', '/perfil'],
    ]);
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Cerrar', hidden: true }));
    expect(sheet().open).toBe(false);
  });

  it('closes the sheet after choosing a section', () => {
    renderAt('/hoy');
    fireEvent.click(screen.getByRole('button', { name: 'Más', hidden: true }));
    fireEvent.click(within(sheet()).getByText('Reportes'));
    expect(sheet().open).toBe(false);
  });

  it('highlights "Más" while on one of its sections, the lab included', () => {
    for (const path of ['/perfil', '/lab/compare']) {
      const { unmount } = renderAt(path);
      expect(screen.getByRole('button', { name: 'Más', hidden: true }).className).toMatch(/active/);
      unmount();
    }
    renderAt('/hoy');
    expect(screen.getByRole('button', { name: 'Más', hidden: true }).className).not.toMatch(
      /active/,
    );
  });
});
