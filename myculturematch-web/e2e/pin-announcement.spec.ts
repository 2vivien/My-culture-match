import { test, expect, type Page } from '@playwright/test';
import { apiOtpLogin, loginByOtp } from './helpers';

/**
 * Community V2 — épingler / désépingler une annonce de tribu.
 *
 * Parcours réel : le propriétaire (test.flow@example.com) crée une tribu et une
 * annonce via l'API, ouvre la tribu dans l'UI, utilise le menu « ... » de la carte
 * d'annonce pour « Pin announcement », vérifie le badge « Épinglé », puis
 * « Unpin announcement » et vérifie que le badge disparaît.
 */

const API_URL = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3000';

interface CreatedTribe {
  id: string;
}

interface CreatedPost {
  id: string;
}

/**
 * Supprime les tribus laissées par une exécution interrompue (tag `tribu-e2e-…`).
 * L'API limite à 5 créations par utilisateur : sans ce garde-fou, un run avorté
 * pourrait bloquer les suivants. On ne touche qu'aux tribus de test clairement
 * identifiables par leur tag.
 */
async function cleanupStaleE2eTribes(token: string): Promise<void> {
  const headers = { Authorization: `Bearer ${token}` };
  const res = await fetch(`${API_URL}/api/tribes/mine`, { headers }).catch(() => null);
  if (!res || !res.ok) return;
  const data = (await res.json()) as { tribes?: Array<{ id: string; tag?: string }> };
  const stale = (data.tribes ?? []).filter((t) => typeof t.tag === 'string' && t.tag.startsWith('tribu-e2e-'));
  await Promise.all(
    stale.map((t) =>
      fetch(`${API_URL}/api/tribes/${t.id}`, { method: 'DELETE', headers }).catch(() => undefined),
    ),
  );
}

async function createTribe(token: string, name: string, tag: string): Promise<string> {
  const res = await fetch(`${API_URL}/api/tribes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      name,
      tag,
      topic: 'traditions',
      visibility: 'public',
      // Le schéma exige au moins 2 règles (l'API applique `rules` optionnel mais min 2 si fourni).
      rules: [
        { title: 'Respect', description: 'Respecter les autres membres de la tribu.' },
        { title: 'Contenu', description: 'Publier du contenu en lien avec la tribu.' },
      ],
    }),
  });
  if (!res.ok) throw new Error(`create tribe ${res.status}: ${await res.text()}`);
  const tribe = (await res.json()) as CreatedTribe;
  if (!tribe.id) throw new Error('create tribe : aucun id renvoyé');
  return tribe.id;
}

async function createAnnouncement(token: string, tribeId: string, title: string): Promise<string> {
  const res = await fetch(`${API_URL}/api/tribes/${tribeId}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      type: 'announcement',
      title,
      body: 'Annonce générée par le test e2e épinglage.',
    }),
  });
  if (!res.ok) throw new Error(`create announcement ${res.status}: ${await res.text()}`);
  const post = (await res.json()) as CreatedPost;
  if (!post.id) throw new Error('create announcement : aucun id renvoyé');
  return post.id;
}

/**
 * Carte d'annonce de TribuPostCard.
 *
 * `TribuPostCard` n'a pas de rôle/aria dédié sur la carte : c'est un `div`.
 * On cible le plus profond des `div` contenant à la fois le titre (h3) et le
 * bouton menu (icône MoreHorizontal de lucide). Le conteneur du menu ne contient
 * pas le titre, et le bloc de contenu ne contient pas le menu → la carte racine
 * est le dernier `div` qui matche.
 *
 * lucide-react 0.546 exporte MoreHorizontal comme alias de l'icône `ellipsis`
 * (classe `lucide-ellipsis`). On accepte aussi `lucide-more-horizontal` pour une
 * éventuelle version où l'icône redevient dédiée.
 */
const MENU_ICON = 'svg.lucide-ellipsis, svg.lucide-more-horizontal';

function announcementCard(page: Page, title: string) {
  return page
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .filter({ has: page.locator(MENU_ICON) })
    .last();
}

test.describe('Community V2 — épinglage d’annonce', () => {
  test('le propriétaire épingle puis désépingle une annonce et voit le badge « Épinglé »', async ({ page }) => {
    const email = 'test.flow@example.com';
    const stamp = Date.now();
    const title = `Annonce épinglée e2e ${stamp}`;

    const token = await apiOtpLogin(email);
    let tribeId: string | undefined;

    try {
      await cleanupStaleE2eTribes(token);
      tribeId = await createTribe(token, `Tribu épinglage ${stamp}`, `tribu-e2e-${stamp}`);
      await createAnnouncement(token, tribeId, title);

      await loginByOtp(page, email, true);
      // Lien profond géré par le mini-routeur : /tribu/:id → onglet Tribu.
      await page.goto(`/tribu/${tribeId}`);

      const card = announcementCard(page, title);
      await expect(card).toBeVisible({ timeout: 20_000 });

      const menuButton = card.locator(`button:has(${MENU_ICON})`).first();
      const badge = card.getByText('Épinglé', { exact: true });

      // 1) Épingler depuis le menu.
      await menuButton.click();
      const pinButton = card.getByRole('button', { name: 'Pin announcement' });
      await expect(pinButton).toBeVisible({ timeout: 15_000 });
      await pinButton.click();

      // 2) Badge affiché après le refetch des posts (React Query) côté UI.
      await expect(badge).toBeVisible({ timeout: 20_000 });

      // Le clic sur l'action ferme le menu (listener document). On ne le rouvre
      // que s'il est déjà refermé, pour rester robuste au timing du refetch.
      const unpinButton = card.getByRole('button', { name: 'Unpin announcement' });
      if (!(await unpinButton.isVisible())) {
        await menuButton.click();
      }
      await expect(unpinButton).toBeVisible({ timeout: 20_000 });
      await unpinButton.click();

      // 3) Badge retiré après désépinglage.
      await expect(badge).toHaveCount(0, { timeout: 20_000 });
    } finally {
      if (tribeId) {
        // Nettoyage : la suppression de la tribu supprime ses posts en cascade.
        await fetch(`${API_URL}/api/tribes/${tribeId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  });
});
