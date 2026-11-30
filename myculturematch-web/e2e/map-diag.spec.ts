import { expect, test } from '@playwright/test';
import { FakeWorld, installFakeApi, KOFI, LEA } from './support/fakeFriendApi';

test('debug liste marqueurs', async ({ browser }) => {
  const world = new FakeWorld([LEA, KOFI]);
  world.link(LEA.id, KOFI.id, 'accepted');
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installFakeApi(context, world, LEA.id);
  const page = await context.newPage();
  await page.goto('/maps');
  await expect(page.locator('.maplibregl-marker').first()).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2000);
  const markers = await page.locator('.maplibregl-marker').evaluateAll((els) => els.map((el) => ({ label: el.getAttribute('aria-label'), box: el.getBoundingClientRect().toJSON(), text: el.textContent?.slice(0,30) })));
  console.log('MARKERS', JSON.stringify(markers, null, 1));
  await context.close();
});
