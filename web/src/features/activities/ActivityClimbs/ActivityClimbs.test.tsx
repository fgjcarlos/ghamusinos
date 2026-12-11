// Contract for the "Subidas clave" card (issue #366).

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ActivityClimb } from '../../../lib/api/lab';
import { ActivityClimbs } from './ActivityClimbs';

function climb(overrides: Partial<ActivityClimb> = {}): ActivityClimb {
  return {
    rank: 1,
    start_idx: 100,
    end_idx: 400,
    start_km: 3.2,
    end_km: 6.2,
    distance_m: 3000,
    gain_m: 300,
    start_ele_m: 470,
    end_ele_m: 770,
    avg_slope_pct: 10,
    max_slope_pct: 14.2,
    duration_s: 1800,
    vam: 600,
    avg_hr: 151.6,
    max_hr: 168,
    ...overrides,
  };
}

const THREE = [
  climb(),
  climb({ rank: 2, start_idx: 600, end_idx: 800, gain_m: 200, start_km: 9.1, end_km: 10.7 }),
  climb({ rank: 3, start_idx: 10, end_idx: 60, gain_m: 120, start_km: 0.5, end_km: 1.7 }),
];

describe('ActivityClimbs', () => {
  it('renders three climbs ordered as received, with their stats', () => {
    render(<ActivityClimbs climbs={THREE} />);
    const items = screen.getAllByRole('button');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('+300 m');
    expect(items[0]).toHaveTextContent('km 3.2 → 6.2');
    expect(items[0]).toHaveTextContent('3.00 km');
    expect(items[0]).toHaveTextContent('10.0 %');
    expect(items[0]).toHaveTextContent('14.2 %');
    expect(items[0]).toHaveTextContent('30:00');
    expect(items[0]).toHaveTextContent('600 m/h');
    expect(items[0]).toHaveTextContent('152 · 168');
    expect(items[1]).toHaveTextContent('+200 m');
    expect(items[2]).toHaveTextContent('+120 m');
  });

  it('describes each climb button with its stats', () => {
    render(<ActivityClimbs climbs={THREE} />);
    const [first] = screen.getAllByRole('button', { pressed: false });
    const describedBy = first?.getAttribute('aria-describedby') ?? '';
    const stats = document.getElementById(describedBy);
    expect(stats).not.toBeNull();
    expect(first).toContainElement(stats);
    expect(stats).toHaveTextContent(/Distancia: .* Pend\. media: .* VAM: /);
    // A button only holds phrasing content: no <dl> or <div> inside.
    expect(first?.querySelector('dl, div')).toBeNull();
  });

  it('renders a single climb', () => {
    render(<ActivityClimbs climbs={[climb()]} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('shows dashes when the activity has no time or heart rate', () => {
    render(
      <ActivityClimbs
        climbs={[climb({ duration_s: null, vam: null, avg_hr: null, max_hr: null })]}
      />,
    );
    const item = screen.getByRole('button');
    expect(item).not.toHaveTextContent('m/h');
    expect(item).toHaveTextContent(/Tiempo: —/);
    expect(item).toHaveTextContent(/FC media: —/);
  });

  it.each([
    ['no_climbs', 'No hay ninguna subida'],
    ['no_altitude', 'no tiene datos de altitud'],
    ['streams_unavailable', 'no tiene el recorrido GPS'],
  ] as const)('explains an empty result (%s)', (reason, copy) => {
    render(<ActivityClimbs climbs={[]} reason={reason} />);
    expect(screen.getByTestId('activity-climbs-empty')).toHaveTextContent(copy);
  });

  it('offers to import the streams only when they are missing', () => {
    const onRefresh = vi.fn();
    const { rerender } = render(
      <ActivityClimbs climbs={[]} reason="streams_unavailable" onRefreshStreams={onRefresh} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Importar recorrido' }));
    expect(onRefresh).toHaveBeenCalledOnce();

    rerender(<ActivityClimbs climbs={[]} reason="no_altitude" onRefreshStreams={onRefresh} />);
    expect(screen.queryByRole('button', { name: 'Importar recorrido' })).toBeNull();
  });

  it('shows loading and error states', () => {
    const { rerender } = render(<ActivityClimbs climbs={[]} loading />);
    expect(screen.getByRole('status')).toHaveTextContent('Calculando subidas');
    rerender(<ActivityClimbs climbs={[]} error="Error 500" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Error 500');
  });

  it('reports hover and focus as preview, and click as a toggle selection', () => {
    const onHover = vi.fn();
    const onSelect = vi.fn();
    const { rerender } = render(
      <ActivityClimbs climbs={THREE} onHover={onHover} onSelect={onSelect} />,
    );
    const items = screen.getAllByRole('button');

    fireEvent.mouseEnter(items[1] as Element);
    expect(onHover).toHaveBeenLastCalledWith(1);
    fireEvent.mouseLeave(items[1] as Element);
    expect(onHover).toHaveBeenLastCalledWith(null);
    fireEvent.focus(items[2] as Element);
    expect(onHover).toHaveBeenLastCalledWith(2);

    fireEvent.click(items[0] as Element);
    expect(onSelect).toHaveBeenLastCalledWith(0);

    rerender(
      <ActivityClimbs climbs={THREE} selectedIndex={0} onHover={onHover} onSelect={onSelect} />,
    );
    const pressed = screen.getAllByRole('button')[0] as Element;
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(pressed);
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('marks the active climb', () => {
    render(<ActivityClimbs climbs={THREE} activeIndex={2} />);
    const items = screen.getAllByRole('button');
    expect(items[2]).toHaveAttribute('data-active', 'true');
    expect(items[0]).not.toHaveAttribute('data-active');
  });
});
