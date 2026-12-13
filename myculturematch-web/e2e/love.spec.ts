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
  await page.getByRole('button', { name: /Demande reçue/ }).click();
  await expect(page.getByText('Exemples (dev)')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pourquoi ce match avec Amina Diallo ?' }).first()).toBeVisible();
  await expect(page.getByText('Amina Diallo, 26').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pourquoi ce match avec Amina Diallo ?' }).first().click();
  await expect(page.getByText('Pourquoi ce match ?')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Accepter Amina Diallo' }).last().click();
});

test('Love #346 : historique côté serveur, survit à la navigation et peut être effacé', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.route('**/api/love/profile', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"completed":true}' }));
  // #346 : l'ancien historique local n'est pas migré, il est purgé au démarrage.
  await page.addInitScript(() => localStorage.setItem('mcm-love-history-v2', '{"state":{"conversations":[{"id":"old","title":"Ancienne conversation locale","messages":[]}]}}'));
  const bodies: Array<Record<string, unknown>> = [];
  await page.route('**/api/love/conversation', (route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"conversationId":"conv-e2e-1","reply":"Bien noté.","remainingSearches":19}' });
  });
  await page.route('**/api/agent/conversations?surface=love', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"conversations":[]}' }));
  await page.route('**/api/agent/conversations/conv-e2e-1', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"deleted":true}' }));
  await page.goto('/love');
  await expect(page.getByText('Matchmaking conversationnel')).toHaveCount(0);
  await expect(page.getByText('Ancienne conversation locale')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mcm-love-history-v2'))).toBeNull();
  await page.getByPlaceholder('Dis-moi ce que tu recherches…').fill('Une personne qui aime voyager');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect.poll(() => bodies.length).toBe(1);
  // Un seul message par tour : le client ne renvoie plus l'historique.
  expect(bodies[0]).toMatchObject({ message: 'Une personne qui aime voyager' });
  expect(bodies[0]).not.toHaveProperty('messages');
  expect(typeof bodies[0]!.clientMessageId).toBe('string');
  await expect(page.getByText('Une personne qui aime voyager').first()).toBeVisible();
  const entryCount = await page.getByText('Une personne qui aime voyager').count();
  expect(entryCount).toBeGreaterThanOrEqual(2); // bulle + entrée d’historique conversation

  await page.locator('nav').getByTitle('Home').click();
  await page.locator('nav').getByTitle('Love').click();
  await expect(page.getByText('Une personne qui aime voyager').first()).toBeVisible();
  await page.getByRole('button', { name: /Effacer/ }).first().click();
  await expect(page.getByText('Une personne qui aime voyager')).toHaveCount(0);
});

test('Love #345 : la recherche ne part qu’au clic, et un résultat vide efface les cartes', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.route('**/api/love/profile', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"completed":true}' }));
  const proposal = { reply: 'J’ai ce qu’il me faut.', phase: 'proposal', criteria: { genders: ['female'], ageMin: 25, relationshipGoal: 'serious' }, missing: [], remainingSearches: 3, ignored: [], confirmation: { snapshotId: 'snap-e2e-1', criteriaHash: 'h', expiresAt: '2099-01-01T00:00:00.000Z' } };
  await page.route('**/api/love/conversation', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(proposal) }));
  let searches = 0;
  await page.route('**/api/love/searches', (route) => {
    searches += 1;
    const results = searches === 1 ? [{ id: 'u-lina', name: 'Lina Kone', age: 27, country: 'Mali', rank: 1, reasons: [], matchScore: 81 }] : [];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ kind: results.length ? 'results' : 'empty', snapshotId: 'snap-e2e-1', reply: results.length ? 'Voilà le seul profil.' : 'Je n’ai trouvé aucun profil.', criteria: proposal.criteria, results, remainingSearches: 2, engine: { algorithmVersion: 'love-v2', policyVersion: 'love-v2-1' } }) });
  });
  await page.goto('/love');

  await page.getByPlaceholder('Dis-moi ce que tu recherches…').fill('Une femme de 25 ans, sérieuse');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByTestId('love-run-search')).toBeVisible();
  expect(searches).toBe(0); // un tour de conversation ne lance jamais le moteur

  await page.getByTestId('love-run-search').click();
  await expect(page.getByText(/Lina Kone/).first()).toBeVisible();
  expect(searches).toBe(1);

  // #347 : l'intérêt passe par la sélection qui a montré la personne, jamais par /love/swipe.
  const actions: Array<Record<string, unknown>> = [];
  let swipes = 0;
  await page.route('**/api/love/swipe', (route) => { swipes += 1; return route.fulfill({ status: 410, contentType: 'application/json', body: '{"error":{"code":"USE_SNAPSHOT_ACTIONS","message":"x"}}' }); });
  await page.route('**/api/love/snapshots/snap-e2e-1/actions', (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    actions.push(body);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ action: 'accept', snapshotId: 'snap-e2e-1', candidateId: 'u-lina', state: 'request_sent', matched: false, replayed: false }) });
  });
  await page.getByRole('button', { name: 'Envoyer une requête' }).first().click();
  await expect(page.getByRole('button', { name: 'Requête envoyée' }).first()).toBeVisible();
  expect(actions).toHaveLength(1);
  expect(actions[0]).toMatchObject({ candidateId: 'u-lina', action: 'accept' });
  expect(typeof actions[0]!.idempotencyKey).toBe('string');
  expect(swipes).toBe(0);

  await page.getByPlaceholder('Dis-moi ce que tu recherches…').fill('Autres profils');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await page.getByTestId('love-run-search').click();
  await expect(page.getByTestId('love-empty-results')).toBeVisible();
  await expect(page.getByText(/Lina Kone/)).toHaveCount(0);
});
