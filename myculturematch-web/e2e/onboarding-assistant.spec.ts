import { test, expect } from '@playwright/test';
import { loginByOtp, uniqueEmail } from './helpers';

/** #349-b — L'assistant préremplit, la personne refuse une valeur : profil inchangé, proposition rejetée. */
test('onboarding assisté : une valeur refusée disparaît du formulaire, rien n’est enregistré', async ({ page }) => {
  await loginByOtp(page, uniqueEmail('onb-assist'), false);
  await expect(page.getByText('Étape 1 sur 6')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Accepter et Continuer' }).click();

  await page.getByRole('button', { name: 'Remplir en discutant' }).click();
  await page.getByPlaceholder('Parle-moi de toi…').fill('Je parle français et wolof, je viens du Sénégal');
  const turn = page.waitForResponse((r) => r.url().endsWith('/api/agent/onboarding/turns'));
  await page.getByRole('button', { name: 'Envoyer à l’assistant' }).click();
  expect((await turn).status()).toBe(200);

  const proposals = page.getByTestId('onboarding-proposals');
  await expect(proposals.getByText('Français, Wolof')).toBeVisible();
  const rejected = page.waitForResponse((r) => /\/api\/agent\/signals\/[^/]+\/reject$/.test(r.url()));
  await proposals.locator('li', { hasText: 'Langues' }).getByRole('button', { name: 'Refuser' }).click();
  expect((await rejected).status()).toBe(200);
  await expect(proposals.getByText('Français, Wolof')).toHaveCount(0);

  // Côté serveur : plus de proposition de langues en attente, et le profil n'est pas rempli.
  const pending = await page.request.get('/api/agent/signals?surface=onboarding');
  const fields = ((await pending.json()) as { proposals: Array<{ field: string }> }).proposals.map((p) => p.field);
  expect(fields).toContain('rootsCountry');
  expect(fields).not.toContain('languages');
  const session = await page.request.get('/api/auth/session');
  expect(((await session.json()) as { user: { profileCompleted?: boolean } }).user.profileCompleted ?? false).toBe(false);
});
