// E2E: installable app (issue #368), against a production build.
// Covers what Lighthouse's "installable" check looks at (manifest, icons,
// service worker in control) and the offline criterion: without network
// the installed app still opens its shell and says it is offline.

import { expect, test, type Page } from '@playwright/test';

async function mockApi(page: Page) {
  await page.route('**/api/config', (route) =>
    route.fulfill({ json: { auth: { mode: 'disabled' } } }),
  );
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 404, json: { title: 'Not Found', status: 404 } }),
  );
}

/** Opens the app and waits until the service worker controls the page. */
async function openControlled(page: Page) {
  await mockApi(page);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // The first load is not controlled yet; the next navigation is.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

test('el manifiesto cumple lo que pide la instalación', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/manifest.webmanifest');

  const res = await request.get(href!);
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest).toMatchObject({
    name: 'Ghamusinos',
    short_name: 'Ghamusinos',
    start_url: '/',
    display: 'standalone',
    theme_color: '#0a0f0d',
    background_color: '#0a0f0d',
  });

  const icons = manifest.icons as Array<{ src: string; sizes: string; purpose?: string }>;
  expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(icons.some((i) => i.purpose === 'maskable')).toBe(true);
  for (const icon of icons) {
    const img = await request.get(`/${icon.src}`);
    expect(img.ok(), icon.src).toBe(true);
    expect(img.headers()['content-type']).toBe('image/png');
  }

  // iOS reads these instead of the manifest.
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/apple-touch-icon-180x180.png',
  );
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0a0f0d');
});

test('el service worker controla la app tras la primera visita', async ({ page }) => {
  await openControlled(page);
  const scope = await page.evaluate(() =>
    navigator.serviceWorker.getRegistration().then((r) => r?.scope),
  );
  expect(scope).toMatch(/:5181\/$/);
});

test('sin conexión abre el shell y avisa de que no hay red', async ({ page, context }) => {
  await openControlled(page);

  // Offline for real: the config request fails like any other.
  await page.unroute('**/api/config');
  await context.setOffline(true);
  await page.goto('/actividades');

  await expect(page.getByRole('alert')).toContainText('Sin conexión');

  // The connection returns: the app retries by itself and loads.
  await page.route('**/api/config', (route) =>
    route.fulfill({ json: { auth: { mode: 'disabled' } } }),
  );
  await context.setOffline(false);
  await expect(page.getByRole('banner')).toBeVisible();
});

test('las rutas del servidor no caen en el shell cacheado', async ({ page, context }) => {
  await openControlled(page);
  // No simulated API either: offline means nothing answers but the cache.
  await page.unrouteAll();
  await context.setOffline(true);

  // A client route opens the cached shell...
  await expect(page.goto('/carreras')).resolves.toBeTruthy();
  // ...but server routes (navigateFallbackDenylist) are never answered with
  // it: offline, the navigation fails instead of showing the SPA.
  for (const path of ['/api/v1/me', '/healthz', '/strava/callback']) {
    await expect(page.goto(path), path).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/);
  }
});
