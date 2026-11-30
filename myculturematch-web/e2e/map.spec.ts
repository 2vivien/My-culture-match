import { expect, test } from '@playwright/test';
import { FakeWorld, installFakeApi, KOFI, LEA } from './support/fakeFriendApi';

test('carte : fond chargé, hauteur correcte et marqueur cliquable', async ({ browser }) => {
  const world = new FakeWorld([LEA, KOFI]);
  world.link(LEA.id, KOFI.id, 'accepted');
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installFakeApi(context, world, LEA.id);
  const page = await context.newPage();
  const cspErrors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('Content Security Policy')) cspErrors.push(m.text()); });

  await page.goto('/maps');
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible({ timeout: 20_000 });
  const height = await page.locator('.maplibregl-map').evaluate((el) => el.getBoundingClientRect().height);
  expect(height).toBeGreaterThan(600);

  const searchButton = page.getByRole('button', { name: 'Rechercher' });
  await searchButton.hover();
  await expect(page.getByText('Rechercher', { exact: true }).last()).toBeVisible();

  const search = page.getByPlaceholder('Search for friends...');
  await expect(search).toBeVisible();
  await page.getByRole('button', { name: 'Masquer la liste' }).click();
  await expect(search).toBeHidden();
  await page.getByRole('button', { name: 'Rechercher' }).click();
  await expect(search).toBeVisible();

  await expect(page.locator('.maplibregl-marker').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('.maplibregl-marker').first().click();
  await expect(page.getByRole('heading', { name: 'Kofi Mensah' })).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).first().click();
  await page.getByRole('button', { name: 'Ajouter une note' }).click();
  await page.getByPlaceholder('Quelque chose à partager ici…').fill('Note de test');
  await page.getByRole('button', { name: 'Publier la note' }).click();
  await expect(page.getByText('Note de test').first()).toBeVisible();

  expect(cspErrors).toEqual([]);
  await context.close();
});
