import { test, expect } from '@playwright/test';
import { apiOtpLogin, getLatestOtp, loginByOtp, uniqueEmail } from './helpers';

const API_URL = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3000';

/** Compte jetable déjà onboardé (la suppression ne doit jamais toucher le compte partagé test.flow). */
async function createOnboardedAccount(email: string): Promise<string> {
  const token = await apiOtpLogin(email);
  const res = await fetch(`${API_URL}/api/onboarding`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      email,
      name: 'Compte Jetable',
      username: `jetable${Date.now()}`,
      avatarSeed: 'seed',
      gender: 'female',
      seeking: 'friendship',
      birthdate: '1995-06-15',
      roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
      languages: ['fr', 'fon'],
      intention: 'dating',
      acceptedTermsAt: new Date().toISOString(),
    }),
  });
  if (res.status !== 201) throw new Error(`onboarding ${res.status}: ${await res.text()}`);
  return token;
}

test.describe('Mes données (RGPD)', () => {
  test('exporter ses données puis supprimer son compte avec le code reçu par email', async ({ page }) => {
    const email = uniqueEmail('rgpd');
    const apiToken = await createOnboardedAccount(email);
    await loginByOtp(page, email, true);

    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Mes données' })).toBeVisible({ timeout: 15_000 });

    // Export : un fichier JSON daté est téléchargé.
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^my-culture-match-donnees-\d{4}-\d{2}-\d{2}\.json$/);
    await expect(page.getByText('Fichier téléchargé.')).toBeVisible();

    // Suppression : avertissement → code par email → code + phrase → déconnexion.
    await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Supprimer mon compte' });
    await expect(dialog.getByText('Cette action est définitive.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Recevoir le code par email' }).click();

    const submit = dialog.getByRole('button', { name: 'Supprimer définitivement mon compte' });
    await expect(submit).toBeDisabled();
    await dialog.getByLabel('Code reçu par email').fill(getLatestOtp(email));
    await expect(submit).toBeDisabled(); // phrase encore absente
    await dialog.getByLabel(/Recopie/).fill('supprimer mon compte');
    await expect(submit).toBeEnabled();
    await submit.click();

    // Déconnecté : la page d'accueil visiteur propose de se connecter.
    await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible({ timeout: 15_000 });

    // Côté serveur : l'ancienne session est révoquée.
    const me = await fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${apiToken}` } });
    expect(me.status).toBe(401);
  });

  test('un code faux affiche une erreur et le compte reste actif', async ({ page }) => {
    const email = uniqueEmail('rgpd-faux');
    const apiToken = await createOnboardedAccount(email);
    await loginByOtp(page, email, true);

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Supprimer mon compte' });
    await dialog.getByRole('button', { name: 'Recevoir le code par email' }).click();

    const real = getLatestOtp(email);
    await dialog.getByLabel('Code reçu par email').fill(real === '000000' ? '111111' : '000000');
    await dialog.getByLabel(/Recopie/).fill('SUPPRIMER MON COMPTE');
    await dialog.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();

    await expect(dialog.getByRole('alert')).toContainText('Code invalide');
    const me = await fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${apiToken}` } });
    expect(me.status).toBe(200);
  });
});
