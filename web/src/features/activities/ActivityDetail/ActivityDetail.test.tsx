// Contract for the activity detail page (issue #366): the climbs card, the
// map and the elevation profile share one selection.

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ActivityClimb } from '../../../lib/api/lab';
import type { MapViewProps } from '../../lab/MapView/MapView';
import {
  ActivityDetail,
  type ActivityTrack,
  type ClimbsState,
  type TrackState,
} from './ActivityDetail';

// jsdom has no WebGL: replace the map with a probe exposing its props.
vi.mock('../../lab/MapView/MapView', () => ({
  MapView: (props: MapViewProps) => (
    <div
      data-testid="map-view"
      data-highlights={props.highlights?.length ?? 0}
      data-active={String(props.activeHighlight)}
      data-focus={String(props.focusHighlight)}
      onClick={() => props.onHighlightClick?.(1)}
    />
  ),
}));

const SUMMARY = {
  name: 'Subida al Pindo',
  sportType: 'TrailRun',
  startedAt: '2026-11-30T08:00:00Z',
  distanceM: 21400,
  movingSeconds: 9000,
  elevationGainM: 1250,
  avgHr: 148,
};

function makeTrack(n = 1000): ActivityTrack {
  const coordinates = Array.from({ length: n }, (_, i) => [-8 + i * 1e-4, 42] as [number, number]);
  const points = Array.from({ length: n }, (_, i) => ({
    distance_m: i * 10,
    elevation_m: 500 + Math.sin(i / 100) * 200,
  }));
  return { coordinates, points };
}

function climb(rank: number, start: number, end: number, gain: number): ActivityClimb {
  return {
    rank,
    start_idx: start,
    end_idx: end,
    start_km: start / 100,
    end_km: end / 100,
    distance_m: (end - start) * 10,
    gain_m: gain,
    start_ele_m: 300,
    end_ele_m: 300 + gain,
    avg_slope_pct: 10,
    max_slope_pct: 15,
    duration_s: 1200,
    vam: 700,
    avg_hr: 150,
    max_hr: 165,
  };
}

const CLIMBS: ClimbsState = {
  kind: 'ready',
  climbs: [climb(1, 470, 780, 400), climb(2, 100, 157, 200), climb(3, 800, 900, 90)],
};
const READY: TrackState = { kind: 'ready', track: makeTrack() };

function renderDetail(
  track: TrackState = READY,
  climbs: ClimbsState = CLIMBS,
  onRefresh?: () => void,
) {
  return render(
    <MemoryRouter>
      <ActivityDetail
        activity={SUMMARY}
        track={track}
        climbs={climbs}
        {...(onRefresh ? { onRefreshStreams: onRefresh } : {})}
      />
    </MemoryRouter>,
  );
}

function bands(): Element[] {
  return Array.from(screen.getByTestId('elevation-profile').querySelectorAll('rect'));
}

describe('ActivityDetail', () => {
  it('renders the header, the climbs card, the map and the profile', () => {
    renderDetail();
    expect(screen.getByRole('heading', { level: 1, name: 'Subida al Pindo' })).toBeInTheDocument();
    expect(screen.getByText('21.4')).toBeInTheDocument();
    expect(screen.getByText('1250')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Subidas clave' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(3);
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-highlights', '3');
    expect(bands()).toHaveLength(3);
  });

  it('hovering a climb previews it on the map and the profile without zooming', () => {
    renderDetail();
    const second = screen.getAllByRole('button', { pressed: false })[1] as Element;
    fireEvent.mouseEnter(second);
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-active', '1');
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-focus', 'null');
    expect(bands()[1]).toHaveAttribute('data-active', 'true');

    fireEvent.mouseLeave(second);
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-active', 'null');
    expect(bands()[1]).not.toHaveAttribute('data-active');
  });

  it('clicking a climb pins it and zooms the map to it; clicking again releases it', () => {
    renderDetail();
    const first = screen.getAllByRole('button', { pressed: false })[0] as Element;
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-focus', '0');
    expect(bands()[0]).toHaveAttribute('data-active', 'true');

    fireEvent.mouseLeave(first);
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-focus', 'null');
  });

  it('a click on the profile or on the map selects the climb in the card', () => {
    renderDetail();
    fireEvent.click(bands()[2] as Element);
    expect(screen.getAllByRole('button')[2]).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByTestId('map-view')); // the probe reports climb 1
    expect(screen.getAllByRole('button')[1]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('button')[2]).toHaveAttribute('aria-pressed', 'false');
  });

  it('hovering a band on the profile marks the climb in the card', () => {
    renderDetail();
    fireEvent.mouseEnter(bands()[1] as Element);
    expect(screen.getAllByRole('button')[1]).toHaveAttribute('data-active', 'true');
  });

  it('does not draw climbs whose indices do not fit the streams', () => {
    renderDetail({ kind: 'ready', track: makeTrack(500) });
    expect(screen.getByTestId('map-view')).toHaveAttribute('data-highlights', '0');
    expect(bands()).toHaveLength(0);
    // The card still lists them.
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it('without streams it shows the import action instead of the map', () => {
    const onRefresh = vi.fn();
    renderDetail(
      { kind: 'needs-refresh', message: 'Sin recorrido.' },
      { kind: 'ready', climbs: [], reason: 'streams_unavailable' },
      onRefresh,
    );
    expect(screen.queryByTestId('map-view')).toBeNull();
    expect(screen.queryByTestId('elevation-profile')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Importar recorrido desde Strava' }));
    fireEvent.click(screen.getByRole('button', { name: 'Importar recorrido' }));
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  it('keeps the map when the climbs request fails', () => {
    renderDetail(READY, { kind: 'error', message: 'Error 500: boom' });
    expect(screen.getByTestId('map-view')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Error 500: boom');
  });
});
