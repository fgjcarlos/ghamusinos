// E2E: the app on a phone (issue #369). At 375 px (the narrowest common
// phone) every route must fit without horizontal scroll and every control
// must offer a touch target of at least 44×44 px. Also covers the mobile
// navigation: the bottom bar, the "Más" sheet and the calendar's week view.
//
// Set MOBILE_SHOTS=<dir> to save a full-page screenshot of each route.

import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './support/mockApi';

const ROUTES = [
  '/hoy',
  '/actividades',
  '/actividades/9000',
  '/calendario',
  '/carreras',
  '/carreras/r1',
  '/rutas',
  '/lab/compare',
  '/entrenos',
  '/dashboard',
  '/reportes',
  '/perfil',
];

const MIN_TARGET = 44;

test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

async function openSettled(page: Page, route: string) {
  await mockApi(page);
  await page.goto(route);
  await expect(page.locator('main h1').first()).toBeVisible();
  // Lazy routes and their data show "Cargando…" first.
  await expect(page.getByText(/^Cargando/)).toHaveCount(0);
}

for (const route of ROUTES) {
  test(`${route} fits 375 px with 44 px touch targets`, async ({ page }) => {
    await openSettled(page, route);

    const result = await page.evaluate((min) => {
      const describe = (el: Element) => {
        const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30);
        const box = el.getBoundingClientRect();
        return `${el.tagName.toLowerCase()} "${label}" ${Math.round(box.width)}×${Math.round(box.height)}`;
      };
      const small = [
        ...document.querySelectorAll('a[href], button, input, select, textarea, [role="button"]'),
      ].filter((el) => {
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || (el as HTMLElement).offsetParent === null)
          return false;
        // WCAG 2.5.8 exempts links inside a sentence.
        if (style.display === 'inline' && el.closest('p, li, dd')) return false;
        // A wrapping label (checkboxes) is the real target.
        const target = el.closest('label') ?? el;
        const box = target.getBoundingClientRect();
        return box.width > 0 && (box.width < min || box.height < min);
      });
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        small: small.map(describe),
      };
    }, MIN_TARGET);

    if (process.env.MOBILE_SHOTS) {
      await page.screenshot({
        path: `${process.env.MOBILE_SHOTS}/${route.slice(1).replaceAll('/', '_')}.png`,
        fullPage: true,
      });
    }
    expect(result.overflow, 'horizontal scroll (px)').toBe(0);
    expect(result.small, 'targets under 44 px').toEqual([]);
  });
}

test('the bottom bar leads to the main sections and "Más" to the rest', async ({ page }) => {
  await openSettled(page, '/hoy');
  const nav = page.getByRole('navigation', { name: 'Principal (móvil)' });
  await expect(nav).toBeVisible();
  // The desktop navigation gives way to the bottom bar.
  await expect(page.getByRole('navigation', { name: 'Principal', exact: true })).toBeHidden();
  await expect(nav.getByRole('link')).toHaveText(['Hoy', 'Actividades', 'Calendario', 'Carreras']);
  await expect(nav.getByRole('link', { name: 'Hoy' })).toHaveAttribute('aria-current', 'page');

  await nav.getByRole('button', { name: 'Más' }).click();
  const sheet = page.getByRole('dialog', { name: 'Más' });
  await expect(sheet.getByRole('link')).toHaveText([
    'Laboratorio',
    'Entrenos',
    'Rendimiento',
    'Reportes',
    'Perfil',
  ]);

  await sheet.getByRole('link', { name: 'Entrenos' }).click();
  await expect(page).toHaveURL(/\/entrenos$/);
  await expect(sheet).toBeHidden();
  // A section in the sheet lights up "Más" in the bar.
  await expect(nav.getByRole('button', { name: 'Más' })).toHaveClass(/active/);

  await nav.getByRole('button', { name: 'Más' }).click();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('the bottom bar clears the home indicator and stays in view', async ({ page }) => {
  await openSettled(page, '/actividades');
  const nav = page.getByRole('navigation', { name: 'Principal (móvil)' });
  await page.mouse.wheel(0, 2000);
  const box = await nav.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.round(box!.y + box!.height)).toBe(812);
});

test('the calendar opens on the week view on a phone', async ({ page }) => {
  await openSettled(page, '/calendario');
  await expect(page.getByRole('button', { name: 'Semana' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a new MCP token and its command fit the phone', async ({ page }) => {
  await openSettled(page, '/perfil');
  await page.getByLabel('Nombre', { exact: true }).fill('Móvil');
  await page.getByRole('button', { name: 'Crear token' }).click();
  const secret = page.getByTestId('mcp-token-secret');
  await expect(secret).toContainText(`ghm_${'x'.repeat(43)}`);
  await expect(secret).toContainText('claude mcp add --transport http ghamusinos');
  if (process.env.MOBILE_SHOTS) {
    await secret.screenshot({ path: `${process.env.MOBILE_SHOTS}/perfil_token.png` });
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal scroll (px)').toBe(0);
});
