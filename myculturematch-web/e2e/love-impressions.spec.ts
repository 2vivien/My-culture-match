import { test, expect } from '@playwright/test';
import { loginByOtp } from './helpers';

/** #350-b : rendu au montage, vue après 1 s visible, fiche ouverte ; un lot par sélection, sans doublon. */
test('Love #350 : les cartes envoient rendu, vue et ouverture de fiche par lot', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.route('**/api/love/profile', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"completed":true}' }));
  await page.route('**/api/agent/conversations?surface=love', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"conversations":[]}' }));
  const proposal = { reply: 'J’ai ce qu’il me faut.', phase: 'proposal', criteria: { genders: ['female'] }, missing: [], remainingSearches: 3, ignored: [], confirmation: { snapshotId: 'snap-imp-1', criteriaHash: 'h', expiresAt: '2099-01-01T00:00:00.000Z' } };
  await page.route('**/api/love/conversation', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(proposal) }));
  const results = [{ id: 'u-lina', name: 'Lina Kone', age: 27, country: 'Mali', rank: 1, reasons: [], matchScore: 81 }];
  await page.route('**/api/love/searches', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ kind: 'results', snapshotId: 'snap-imp-1', reply: 'Voilà.', criteria: proposal.criteria, results, remainingSearches: 2, engine: { algorithmVersion: 'love-v2', policyVersion: 'love-v2-1' } }) }));
  const batches: Array<Array<{ candidateId: string; event: string; rank?: number }>> = [];
  await page.route('**/api/love/snapshots/snap-imp-1/impressions', (route) => {
    batches.push((route.request().postDataJSON() as { events: [] }).events);
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"accepted":1,"duplicates":0,"rejected":[]}' });
  });

  await page.goto('/love');
  await page.getByPlaceholder('Dis-moi ce que tu recherches…').fill('Une femme');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await page.getByTestId('love-run-search').click();
  await page.getByTestId('love-match-card').first().scrollIntoViewIfNeeded();
  await expect(page.getByTestId('love-match-card').first()).toBeVisible();

  await expect.poll(() => batches.flat().map((e) => e.event).sort(), { timeout: 8000 }).toEqual(['seen', 'ui_rendered']);
  expect(batches.flat().every((e) => e.candidateId === 'u-lina' && e.rank === 1)).toBe(true);

  await page.getByRole('button', { name: 'Voir le profil de Lina Kone' }).click();
  await expect.poll(() => batches.flat().filter((e) => e.event === 'profile_open').length, { timeout: 8000 }).toBe(1);
});
