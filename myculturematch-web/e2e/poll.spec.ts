import { test, expect, type Page } from '@playwright/test';
import { createRemotePoll, loginByOtp, uniqueEmail } from './helpers';

/**
 * Community V2 — sondages (issue #182).
 * - création via le composeur réel (onglet Poll → question + options → Publish Poll) ;
 * - vote via l'UI sur un sondage d'un autre utilisateur, puis affichage des résultats.
 */

const API_URL = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3000';

async function loginAsApp(page: Page): Promise<void> {
  await loginByOtp(page, 'test.flow@example.com', true);
}

test.describe('Community V2 — sondages', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsApp(page);
  });

  test('le composeur expose les champs du sondage et publie', async ({ page }) => {
    const question = `Culture préférée e2e ${Date.now()}`;

    await page.getByTitle('Create a post').click();
    await expect(page.getByRole('heading', { name: 'Create Post' })).toBeVisible();

    await page.getByRole('tab', { name: 'Poll' }).click();
    // Champs spécifiques au type : question, options, date de clôture optionnelle.
    await page.getByLabel(/Poll question/).fill(question);
    await page.getByLabel('Poll option 1').fill('Japon');
    await page.getByLabel('Poll option 2').fill('Brésil');

    await page.getByRole('button', { name: 'Publish Poll' }).click();
    await expect(page.locator('nav').getByTitle('Home')).toBeVisible({ timeout: 15_000 });
  });

  test('un membre vote sur le sondage d’un autre utilisateur et voit les résultats', async ({ page }) => {
    const question = `Sondage vote e2e ${Date.now()}`;
    const { token, postId } = await createRemotePoll(uniqueEmail('poll-author'), question, ['Japon', 'Brésil']);

    try {
      // Tri "Hot" = filtre for-you : le post d'un autre utilisateur y apparaît.
      await page.getByRole('button', { name: 'Best', exact: true }).click();
      await page.locator('main div.w-40').getByText('Hot', { exact: true }).click();

      const post = page.locator('article').filter({ hasText: question });
      await expect(post).toBeVisible({ timeout: 20_000 });

      // Avant le vote : résultats masqués (option 2 — visibles après avoir voté).
      await expect(post.getByText('Results will appear after you vote')).toBeVisible({ timeout: 10_000 });
      await expect(post.getByText('100%')).toHaveCount(0);

      await post.getByText('Japon', { exact: true }).click();

      // Après le vote : 1 vote, 100 % pour l'option choisie.
      await expect(post.getByText('1 vote')).toBeVisible({ timeout: 10_000 });
      await expect(post.getByText('100%')).toBeVisible();
    } finally {
      await fetch(`${API_URL}/api/posts/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  });
});
