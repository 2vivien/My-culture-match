import { test, expect, type Page } from '@playwright/test';
import { forceAdminRole, setUserRole, loginByOtp, createRemoteUserAndPost, uniqueEmail } from './helpers';

async function loginAsApp(page: Page): Promise<void> {
  await loginByOtp(page, 'test.flow@example.com', true);
}

test.describe('Application connectée', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsApp(page);
  });

  test('le feed s’affiche avec les onglets de tri', async ({ page }) => {
    const nav = page.locator('nav');
    await expect(nav.getByTitle('Home')).toBeVisible();
    await expect(nav.getByTitle('Popular')).toBeVisible();
    await expect(nav.getByTitle('New')).toBeVisible();
  });

  test('navigation : Love, Explore, Connexion, Profile', async ({ page }) => {
    const nav = page.locator('nav');
    await nav.getByTitle('Love').click();
    // La page Love affiche désormais deux titres (page + questionnaire) : `.first()`
    // évite la violation de mode strict sans changer l'intention (page rendue).
    await expect(page.getByRole('heading', { name: /Faisons connaissance|Matchmaking conversationnel/ }).first()).toBeVisible();

    await nav.getByTitle('Explore').click();
    await expect(page.getByRole('heading', { name: 'Explore Communities' })).toBeVisible();

    await nav.getByTitle('Friends').click();
    await expect(page.locator('main, .flex-1').first()).toBeVisible();

    await nav.getByTitle('Profil').click();
    await expect(page.locator('main, .flex-1').first()).toBeVisible();
  });

  test('création d’un post (bouton header)', async ({ page }) => {
    await page.getByTitle('Create a post').click();
    await expect(page.getByRole('heading', { name: 'Create Post' })).toBeVisible();
  });

  test('publication via l’UI : formulaire + bouton Publish Post → retour Home', async ({ page }) => {
    await page.getByTitle('Create a post').click();
    await expect(page.getByRole('heading', { name: 'Create Post' })).toBeVisible();

    await page.getByPlaceholder('Title').fill('Titre post e2e');
    await page.getByPlaceholder('Body text (required)').fill(`Post e2e vérification ${Date.now()}`);
    await page.getByRole('button', { name: 'Publish Post' }).click();

    await expect(page.locator('nav').getByTitle('Home')).toBeVisible({ timeout: 15_000 });
  });

  test('boutons d’interaction sur un post réel d’un autre utilisateur (flag + menu)', async ({ page }) => {
    const body = `Partage communautaire e2e ${Date.now()}`;
    const created = await createRemoteUserAndPost(uniqueEmail('e2e-post-author'), body);

    try {
      // Tri "Hot" = filtre for-you → posts des autres utilisateurs (l'auteur est exclu de son propre feed)
      await page.getByRole('button', { name: 'Best', exact: true }).click();
      await page.locator('main div.w-40').getByText('Hot', { exact: true }).click();

      const post = page.locator('article').filter({ hasText: body });
      await expect(post).toBeVisible({ timeout: 20_000 });

      // Bouton like ("flag") : clic → "1", re-clic → "flag" (POST /api/posts/:id/like)
      const flag = post.getByRole('button', { name: 'flag', exact: true });
      await expect(flag).toBeVisible();
      await flag.click();
      await expect(post.getByRole('button', { name: '1', exact: true })).toBeVisible({ timeout: 10_000 });
      await post.getByRole('button', { name: '1', exact: true }).click();
      await expect(post.getByRole('button', { name: 'flag', exact: true })).toBeVisible({ timeout: 10_000 });

      // Menu "..." du post : Save / Copy / Report sont cliquables (terrain réel).
      // Le flux général est en mode `communityOnly` : le 1er bouton de l'article est
      // celui de la communauté (navigation), pas le menu. On cible le bouton icône
      // par son libellé accessible (aria-label="Options du post").
      const menuBtn = post.getByRole('button', { name: 'Options du post' });
      // Le menu se referme seul via setTimeout (800 ms après Save, 1200 ms après
      // Copy). On attend sa disparition comme barrière de synchronisation au lieu
      // d'un waitForTimeout arbitraire, sinon le clic suivant le referme au lieu
      // de l'ouvrir et « Report Content » reste introuvable.
      const menuClosed = () => expect(post.getByText('Report Content')).toBeHidden();

      await menuBtn.click();
      await post.getByText('Save this Post').click();
      await expect(post.getByText('Post Saved!')).toBeVisible();
      await menuClosed();

      // Le menu du flux communautaire propose Copy Link au lieu de Mute Notifications.
      await menuBtn.click();
      await post.getByText('Copy Link').click();
      await expect(post.getByText('Copied Link!')).toBeVisible();
      await menuClosed();

      page.once('dialog', (d) => d.accept());
      await menuBtn.click();
      await post.getByText('Report Content').click();
    } finally {
      // Nettoyage : suppression du post créé pour ne pas gonfler le feed for-you
      await fetch(`http://localhost:3000/api/posts/${created.postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${created.token}` },
      }).catch(() => {});
    }
  });

  test('le chat popup s’ouvre depuis Messages et charge les conversations réelles', async ({ page }) => {
    await page.getByTitle('Messages').click();
    await expect(page.getByRole('heading', { name: 'Messages', exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByPlaceholder('Rechercher...')).toBeVisible({ timeout: 10_000 });
  });

  test('onglet Admin accessible pour un role admin — routes réelles', async ({ page }) => {
    // Le compte partagé redevient « user » après le test, même en cas d'échec.
    await forceAdminRole(page);
    try {
      await expect(page.getByTitle('Admin')).toBeVisible({ timeout: 15_000 });
      await page.getByTitle('Admin').click();

      await expect(page.getByRole('heading', { name: 'Admin Panel' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible({ timeout: 15_000 });

      // #350-c : panneau Love, agrégats réels lus dans les vues de matching.
      await page.getByRole('button', { name: 'Love', exact: true }).click();
      await expect(page.getByTestId('admin-love-metrics')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('admin-love-by-rank')).toBeVisible();

      await page.getByRole('button', { name: 'Activity Logs' }).click();
      await expect(page.getByRole('heading', { name: 'Activity Logs' })).toBeVisible();

      await page.getByRole('button', { name: 'Système' }).click();
      await expect(page.getByRole('heading', { name: 'Système', exact: true })).toBeVisible();
    } finally {
      setUserRole('test.flow@example.com', 'user');
    }
  });
});