import { test, expect } from '@playwright/test';
import { loginByOtp } from './helpers';

// Micro factice de Chromium : aucune vraie capture, aucune invite.
test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

/** #349-c — Dictée : le texte revient dans le champ, relu, puis part avec le canal audio_transcript. */
test('Love #349 : dictée relue avant envoi, métadonnées seulement', async ({ page }) => {
  await loginByOtp(page, 'test.flow@example.com', true);
  await page.route('**/api/love/profile', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"completed":true}' }));
  await page.route('**/api/agent/conversations?surface=love', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"conversations":[]}' }));
  const uploads: Array<string | null> = [];
  await page.route('**/api/agent/transcriptions', (route) => {
    uploads.push(route.request().headers()['content-type'] ?? null);
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"text":"une femme qui aime lire","lang":"fr","durationMs":1500,"sttStatus":"ok","provider":"fake"}' });
  });
  const turns: Array<Record<string, unknown>> = [];
  await page.route('**/api/love/conversation', (route) => {
    turns.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"conversationId":"conv-voice","reply":"Bien noté.","phase":"clarifying","criteria":{},"missing":[],"remainingSearches":19}' });
  });
  await page.goto('/love');

  await page.getByTestId('love-mic').click();
  await expect(page.getByRole('button', { name: 'Arrêter la dictée' })).toBeVisible();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Arrêter la dictée' }).click();

  const field = page.getByPlaceholder('Dis-moi ce que tu recherches…');
  await expect(field).toHaveValue('une femme qui aime lire');
  expect(uploads[0]).toContain('multipart/form-data');
  expect(turns).toHaveLength(0); // rien ne part sans l'envoi de l'utilisateur

  await field.fill('une femme qui aime lire, entre 30 et 40 ans');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect.poll(() => turns.length).toBe(1);
  expect(turns[0]).toMatchObject({ message: 'une femme qui aime lire, entre 30 et 40 ans', channel: 'audio_transcript', audio: { mime: 'audio/webm', sttStatus: 'ok', durationMs: 1500 } });
});
