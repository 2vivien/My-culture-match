import { test, expect } from '@playwright/test';
import { loginByOtp } from './helpers';

// DOC-002 : pages documentaires publiques (sans compte), liens existants câblés,
// responsive. Aucun backend requis hormis la session de test pour les entrées connectées.
const DOCS: Array<{ path: string; heading: string }> = [
  { path: '/confidentialite', heading: 'Politique de confidentialité' },
  { path: '/conditions', heading: 'Conditions générales d’utilisation' },
  { path: '/regles', heading: 'Règles de la communauté' },
  { path: '/donnees', heading: 'Vos données personnelles' },
  { path: '/consentement', heading: 'Consentement et confidentialité' },
  { path: '/aide', heading: 'Aide' },
];

test.describe('Documentation publique (DOC-002)', () => {
  for (const doc of DOCS) {
    test(`visiteur sans compte : ${doc.path} est consultable`, async ({ page }) => {
      await page.goto(doc.path);
      await expect(page.getByRole('heading', { name: doc.heading, level: 1 })).toBeVisible();
      await expect(page.getByText('Version 1.0').first()).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(doc.path);
    });
  }

  test('panneau visiteur : les liens légaux mènent aux documents', async ({ page }) => {
    await page.goto('/');
    const privacy = page.getByRole('link', { name: 'Politique de confidentialité' }).first();
    await expect(privacy).toHaveAttribute('href', '/confidentialite');
    await privacy.click();
    await expect(page.getByRole('heading', { name: 'Politique de confidentialité', level: 1 })).toBeVisible({ timeout: 20_000 });
  });

  test('modale d’authentification : les liens Conditions/Confidentialité sont actifs', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const terms = dialog.getByRole('link', { name: 'Conditions d’Utilisation' });
    await expect(terms).toHaveAttribute('href', '/conditions');
    // Le clic souris Playwright n'atteint pas l'ancre dans la modale animée
    // (frameUrl inchangée dans la trace) : clic DOM direct, navigation réelle ensuite.
    await terms.evaluate((e) => (e as HTMLAnchorElement).click());
    await expect(page.getByRole('heading', { name: 'Conditions générales d’utilisation', level: 1 })).toBeVisible({ timeout: 20_000 });
  });

  test('sidebar connectée : Privacy Policy mène à la politique de confidentialité', async ({ page }) => {
    await loginByOtp(page, 'test.flow@example.com', true);
    const link = page.getByRole('link', { name: 'Privacy Policy' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page.getByRole('heading', { name: 'Politique de confidentialité', level: 1 })).toBeVisible({ timeout: 20_000 });
    expect(new URL(page.url()).pathname).toBe('/confidentialite');
  });

  test('réglages confidentialité : lien vers la politique', async ({ page }) => {
    await loginByOtp(page, 'test.flow@example.com', true);
    // Navigation in-app (pas de goto('/settings') : la garde peut rediriger Home
    // pendant la restauration de session — race connue ANO-03).
    await page.evaluate(async () => {
      const p = '/src/lib/router.ts';
      const mod = (await import(/* @vite-ignore */ p)) as { navigate: (tab: string) => void };
      mod.navigate('Settings');
    });
    await page.getByRole('button', { name: 'Privacy' }).click();
    const link = page.getByRole('link', { name: 'Lire la politique de confidentialité' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page.getByRole('heading', { name: 'Politique de confidentialité', level: 1 })).toBeVisible({ timeout: 20_000 });
  });

  test('autres documents : bascule instantanée sans rechargement, URL synchronisée', async ({ page }) => {
    await page.goto('/confidentialite');
    await expect(page.getByRole('heading', { name: 'Politique de confidentialité', level: 1 })).toBeVisible();
    await page.evaluate(() => { (window as unknown as Record<string, unknown>).__docsNoReload = 'present'; });
    await page.getByRole('button', { name: 'Aide', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Aide', level: 1 })).toBeVisible({ timeout: 20_000 });
    expect(new URL(page.url()).pathname).toBe('/aide');
    const marker = await page.evaluate(() => (window as unknown as Record<string, unknown>).__docsNoReload);
    expect(marker).toBe('present');
  });

  test('responsive : page lisible en viewport mobile sans débordement horizontal', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto('/confidentialite');
      await expect(page.getByRole('heading', { name: 'Politique de confidentialité', level: 1 })).toBeVisible({ timeout: 20_000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  });

  test('sommaire : navigation par sections dans les documents Markdown', async ({ page }) => {
    await page.goto('/confidentialite');
    const sommaire = page.getByRole('navigation', { name: 'Sommaire du document' });
    await expect(sommaire).toBeVisible({ timeout: 20_000 });
    await sommaire.getByRole('button', { name: '9. Durées de conservation' }).click();
    await expect(page.getByRole('heading', { name: '9. Durées de conservation' })).toBeVisible({ timeout: 20_000 });
    // Même contrôle sur les Règles de la communauté.
    await page.goto('/regles');
    const sommaireRegles = page.getByRole('navigation', { name: 'Sommaire du document' });
    await expect(sommaireRegles).toBeVisible({ timeout: 20_000 });
    await sommaireRegles.getByRole('button', { name: '9. Signalement et traitement des violations' }).click();
    await expect(page.getByRole('heading', { name: '9. Signalement et traitement des violations' })).toBeVisible({ timeout: 20_000 });
  });
});
