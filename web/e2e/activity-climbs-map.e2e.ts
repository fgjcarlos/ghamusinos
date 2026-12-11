// E2E: climbs highlighted on the activity detail map (issue #393).
// Covers the MapLibre side of #366 that the unit tests cannot reach:
// the active-climb filter, the camera framing a climb, clicking a climb on
// the map and the mobile order of the card and the map.

import { expect, test, type Locator, type Page } from '@playwright/test';

const ACTIVITY_ID = '424242';
const POINTS = 200;

type LngLat = [number, number];

// A smooth route heading east with a gentle north-south wave, so every
// climb spans some area on the map. Index i lives at TRACK[i].
const TRACK: LngLat[] = Array.from({ length: POINTS }, (_, i) => [
  -8.2 + i * 0.001,
  42.5 + 0.01 * Math.sin(i / 25),
]);
const ALTITUDE = Array.from({ length: POINTS }, (_, i) => 400 + 150 * Math.sin(i / 20));

// Three non-overlapping climbs, ranked by D+ as the backend returns them.
const CLIMBS = [climb(1, 20, 60, 180), climb(2, 140, 180, 120), climb(3, 90, 110, 60)];

function climb(rank: number, startIdx: number, endIdx: number, gain: number) {
  return {
    rank,
    start_idx: startIdx,
    end_idx: endIdx,
    start_km: startIdx / 10,
    end_km: endIdx / 10,
    distance_m: (endIdx - startIdx) * 100,
    gain_m: gain,
    start_ele_m: ALTITUDE[startIdx],
    end_ele_m: ALTITUDE[endIdx],
    avg_slope_pct: 8,
    max_slope_pct: 15,
    duration_s: 900,
    vam: 720,
    avg_hr: 150,
    max_hr: 168,
  };
}

const ACTIVITY = {
  id: { bytes: 'AAAAAAAAAAAAAAAAAAAAAA==', valid: true },
  user_id: { bytes: 'AAAAAAAAAAAAAAAAAAAAAA==', valid: true },
  external_source: 'strava',
  external_id: Number(ACTIVITY_ID),
  name: 'Tirada larga por el monte',
  sport_type: 'TrailRun',
  started_at: '2026-11-28T08:30:00Z',
  elapsed_seconds: 7400,
  moving_seconds: 7200,
  distance_meters: null,
  elevation_gain_m: null,
  avg_hr: null,
  max_hr: null,
  avg_power: null,
  raw_payload: null,
  created_at: '2026-11-28T12:00:00Z',
  updated_at: '2026-11-28T12:00:00Z',
};

// 1×1 transparent PNG served for every map tile: no external network.
const BLANK_TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

async function mockApi(page: Page) {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: BLANK_TILE }),
  );
  // Fallback first: Playwright tries the most recently added route first.
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 404, json: { title: 'Not Found', status: 404 } }),
  );
  // Signed in as with AUTH_DISABLED: no Clerk, no Authorization header.
  await page.route('**/api/config', (route) =>
    route.fulfill({ json: { auth: { mode: 'disabled' } } }),
  );
  await page.route(`**/api/v1/activities/${ACTIVITY_ID}`, (route) =>
    route.fulfill({ json: ACTIVITY }),
  );
  await page.route(`**/api/v1/activities/${ACTIVITY_ID}/streams`, (route) =>
    route.fulfill({
      json: {
        activity_id: ACTIVITY_ID,
        streams: {
          latlng: TRACK.map(([lng, lat]) => [lat, lng]),
          altitude: ALTITUDE,
          time: Array.from({ length: POINTS }, (_, i) => i * 36),
        },
      },
    }),
  );
  await page.route(`**/api/v1/activities/${ACTIVITY_ID}/climbs?*`, (route) =>
    route.fulfill({ json: { activity_id: ACTIVITY_ID, climbs: CLIMBS } }),
  );
}

/** Opens the detail page and waits until the map has its climb layers. */
async function openActivity(page: Page): Promise<Locator> {
  await mockApi(page);
  await page.goto(`/actividades/${ACTIVITY_ID}`);
  const map = page.getByTestId('map-view');
  await expect
    .poll(() =>
      map.evaluate((el) => {
        const m = (el as MapContainer).__map;
        return !!m && m.loaded() && !!m.getLayer('highlights-active');
      }),
    )
    .toBe(true);
  return map;
}

interface MapContainer extends HTMLElement {
  __map?: import('maplibre-gl').Map;
}

function climbButton(page: Page, rank: number): Locator {
  return page.getByRole('button', { name: new RegExp(`^Subida ${rank}:`) });
}

function activeFilter(map: Locator) {
  return map.evaluate((el) => (el as MapContainer).__map?.getFilter('highlights-active'));
}

interface Box {
  west: number;
  south: number;
  east: number;
  north: number;
}

function boxOf(coords: LngLat[]): Box {
  const lngs = coords.map(([lng]) => lng);
  const lats = coords.map(([, lat]) => lat);
  return {
    west: Math.min(...lngs),
    south: Math.min(...lats),
    east: Math.max(...lngs),
    north: Math.max(...lats),
  };
}

function mapBox(map: Locator): Promise<Box | null> {
  return map.evaluate((el) => {
    const m = (el as MapContainer).__map;
    if (!m || m.isMoving()) return null;
    const b = m.getBounds();
    return { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };
  });
}

test.describe('Detalle de actividad: subidas en el mapa', () => {
  test('al pasar el ratón por una subida de la tarjeta, el mapa la resalta', async ({ page }) => {
    const map = await openActivity(page);
    expect(await activeFilter(map)).toEqual(['==', ['get', 'idx'], -1]);

    await climbButton(page, 2).hover();
    await expect.poll(() => activeFilter(map)).toEqual(['==', ['get', 'idx'], 1]);

    await page.getByRole('heading', { level: 1 }).hover();
    await expect.poll(() => activeFilter(map)).toEqual(['==', ['get', 'idx'], -1]);
  });

  test('al hacer clic en una subida, el mapa la encuadra', async ({ page }) => {
    const map = await openActivity(page);
    const whole = boxOf(TRACK);
    const target = boxOf(TRACK.slice(CLIMBS[1]!.start_idx, CLIMBS[1]!.end_idx + 1));

    await climbButton(page, 2).click();
    await expect(climbButton(page, 2)).toHaveAttribute('aria-pressed', 'true');

    // Wait for the camera to settle, then check it frames the climb: the
    // whole climb is visible and the view is far tighter than the track.
    await expect.poll(() => mapBox(map).then((b) => b !== null && contains(b, target))).toBe(true);
    const view = (await mapBox(map))!;
    expect(view.east - view.west).toBeLessThan((whole.east - whole.west) / 2);
    const climbCentre = (target.west + target.east) / 2;
    expect((view.west + view.east) / 2).toBeCloseTo(climbCentre, 2);
  });

  test('al hacer clic en el tramo del mapa, la subida queda marcada en la tarjeta', async ({
    page,
  }) => {
    const map = await openActivity(page);
    await expect(climbButton(page, 3)).toHaveAttribute('aria-pressed', 'false');

    // Pixel of the middle point of climb 3 inside the map container.
    const mid = TRACK[Math.round((CLIMBS[2]!.start_idx + CLIMBS[2]!.end_idx) / 2)]!;
    const point = await map.evaluate((el, lngLat) => {
      const p = (el as MapContainer).__map!.project(lngLat);
      return { x: p.x, y: p.y };
    }, mid);

    await map.click({ position: point });
    await expect(climbButton(page, 3)).toHaveAttribute('aria-pressed', 'true');
    await expect(climbButton(page, 1)).toHaveAttribute('aria-pressed', 'false');
  });

  test('en un móvil de 375 px la tarjeta de subidas va antes que el mapa', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const map = await openActivity(page);
    const card = page.getByRole('region', { name: 'Subidas clave' });

    const cardBox = (await card.boundingBox())!;
    const mapBoxPx = (await map.boundingBox())!;
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(mapBoxPx.y);
    // Single column: neither overflows the viewport sideways.
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(375);
    expect(mapBoxPx.x + mapBoxPx.width).toBeLessThanOrEqual(375);
  });
});

function contains(outer: Box, inner: Box): boolean {
  return (
    outer.west <= inner.west &&
    outer.south <= inner.south &&
    outer.east >= inner.east &&
    outer.north >= inner.north
  );
}
