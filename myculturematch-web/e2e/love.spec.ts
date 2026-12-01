import { test, expect } from '@playwright/test';
import { loginByOtp } from './helpers';

test('Love : première question dans la discussion et historique à droite', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.goto('/love');
  await page.waitForTimeout(6000);

  await expect(page.getByText('Matchmaking conversationnel')).toBeVisible();
  await expect(page.getByText(/Faisons connaissance \(1\/6\)/)).toBeVisible();
  await expect(page.getByText('Qu’est-ce que tu recherches en ce moment ?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Une relation sérieuse' })).toBeVisible();
  await expect(page.getByText('Historique', { exact: true })).toBeVisible();
});
