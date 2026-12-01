import { test, expect, type Page } from '@playwright/test';
import { apiOtpLogin, loginByOtp } from './helpers';

/**
 * Community V2 — édition d'un post par son auteur.
 *
 * L'auteur crée un post Text via l'API (même compte que la session UI), le retrouve
 * dans l'onglet « Posts » de son profil, ouvre son menu puis « Edit post », change
 * le contenu et vérifie que la carte affiche bien la nouvelle valeur (et plus
 * l'ancienne). Le post est supprimé en fin de test pour ne pas polluer le profil.
 */

const API_URL = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3000';

/** Crée un post Text pour l'utilisateur authentifié et retourne son id. */
async function createTextPost(token: string, title: string, body: string): Promise<string> {
  const res = await fetch(`${API_URL}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'Text', title, body }),
  });
  if (!res.ok) throw new Error(`create post ${res.status}: ${await res.text()}`);
  const post = (await res.json()) as { id: string };
  return post.id;
}

/** Supprime le post créé (best-effort : le test ne doit pas échouer sur le nettoyage). */
async function deletePost(token: string, postId: string): Promise<void> {
  await fetch(`${API_URL}/api/posts/${postId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

/** Ouvre l'onglet « Posts » du profil courant (l'onglet par défaut, cliqué par sûreté). */
async function openProfilePosts(page: Page): Promise<void> {
  const nav = page.locator('nav');
  await nav.getByTitle('Profil').click();
  await page.getByRole('button', { name: 'Posts', exact: true }).click();
}

test.describe('Community V2 — édition d’un post', () => {
  test('l’auteur modifie son post via le menu « Edit post »', async ({ page }) => {
    const email = 'test.flow@example.com';
    const stamp = Date.now();
    const initialBody = `Corps initial e2e ${stamp}`;
    const updatedBody = `Contenu modifié e2e ${stamp}`;

    let token: string | null = null;
    let postId: string | null = null;

    try {
      await loginByOtp(page, email, true);

      // Même compte (email) que la session UI : l'auteur du post est donc l'utilisateur courant.
      token = await apiOtpLogin(email);
      postId = await createTextPost(token, 'Titre e2e edit', initialBody);

      // Recharge pour que le feed (source de l'onglet Posts) contienne le post fraîchement créé.
      await page.reload();
      await expect(page.locator('nav').getByTitle('Home')).toBeVisible({ timeout: 15_000 });

      await openProfilePosts(page);

      const post = page.locator('article').filter({ hasText: initialBody });
      await expect(post).toBeVisible({ timeout: 20_000 });

      // Menu du post → « Edit post » (visible uniquement pour l'auteur).
      await post.getByRole('button', { name: 'Options du post' }).click();
      await post.getByRole('button', { name: 'Edit post' }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Modifier la publication' })).toBeVisible();
      await expect(dialog.getByLabel('Contenu')).toHaveValue(initialBody);

      await dialog.getByLabel('Contenu').fill(updatedBody);
      await dialog.getByRole('button', { name: 'Enregistrer' }).click();

      await expect(dialog).toBeHidden({ timeout: 15_000 });

      // La carte affiche le nouveau contenu et l'ancien a disparu.
      const updatedPost = page.locator('article').filter({ hasText: updatedBody });
      await expect(updatedPost).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('article').filter({ hasText: initialBody })).toHaveCount(0, {
        timeout: 15_000,
      });
    } finally {
      if (token && postId) await deletePost(token, postId);
    }
  });
});
