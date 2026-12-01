import { test, expect } from '@playwright/test';
import { loginByOtp } from './helpers';

test('Love : première question dans la discussion et historique à droite', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.goto('/love');
  await page.waitForTimeout(6000);

  await expect(page.getByText('Love AI', { exact: true })).toBeVisible();
  await expect(page.getByText(/recherches aujourd’hui/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Modifier mes préférences/ })).toHaveCount(0);
  await expect(page.getByText(/Faisons connaissance \(1\/6\)/)).toBeVisible();
  await expect(page.getByText('Qu’est-ce que tu recherches en ce moment ?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Une relation sérieuse' })).toBeVisible();
  await expect(page.getByText('Historique', { exact: true })).toBeVisible();
});

test('Love : demandes reçues avec pastille et ouverture du profil', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.route('**/api/love/requests', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ requests: [{ userId: 'u-amina', name: 'Amina Diallo', username: 'amina', avatar: null, bio: 'Danse et poésie', country: 'Sénégal', location: null, age: 26, matchScore: 88, receivedAt: '2026-01-01T10:00:00.000Z' }] }),
  }));
  await page.route('**/api/love/requests/u-amina/accept', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"matched":false}' }));
  await page.goto('/love');
  await page.getByRole('button', { name: 'Demandes Love' }).click();
  await expect(page.getByText('Exemples de demandes')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pourquoi ce match avec Amina Diallo ?' }).first()).toBeVisible();
  await expect(page.getByText('Amina Diallo, 26').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pourquoi ce match avec Amina Diallo ?' }).first().click();
  await expect(page.getByText('Pourquoi ce match ?')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Accepter Amina Diallo' }).last().click();
});

test('Love : l’historique survit à la navigation et peut être effacé', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.route('**/api/love/profile', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"completed":true}' }));
  await page.route('**/api/love/conversation', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"reply":"Bien noté.","remainingSearches":19}' }));
  await page.goto('/love');
  await expect(page.getByText('Matchmaking conversationnel')).toHaveCount(0);
  await page.getByPlaceholder('Dis-moi ce que tu recherches…').fill('Une personne qui aime voyager');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByText('Une personne qui aime voyager').first()).toBeVisible();
  const entryCount = await page.getByText('Une personne qui aime voyager').count();
  expect(entryCount).toBeGreaterThanOrEqual(2); // bulle + entrée d’historique conversation

  await page.locator('nav').getByTitle('Home').click();
  await page.locator('nav').getByTitle('Love').click();
  await expect(page.getByText('Une personne qui aime voyager').first()).toBeVisible();
  await page.getByRole('button', { name: /Effacer/ }).first().click();
  await expect(page.getByText('Une personne qui aime voyager')).toHaveCount(0);
});
