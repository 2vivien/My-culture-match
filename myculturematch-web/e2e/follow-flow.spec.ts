import { test, expect, type Browser, type Page } from '@playwright/test';
import {
  AMINA, FakeWorld, KOFI, LEA,
  installFakeApi, openFollows, openMaps, setGeoMode,
} from './support/fakeFollowApi';

/**
 * Parcours Follow/Following : suggestion → demande → acceptation, puis carte People Nearby.
 *
 * 100 % simulé : aucune API, aucun Redis, aucun OTP (voir support/fakeFollowApi.ts).
 * Prérequis : seulement le serveur Vite (`npm run dev`, http://localhost:5173) et chromium.
 * Chaque test construit son propre monde en mémoire : pas d'ordre ni d'état partagé entre tests.
 */

// MapLibre exige WebGL ; en headless, on autorise explicitement le rendu logiciel (SwiftShader).
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

async function openAs(browser: Browser, world: FakeWorld, userId: string): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installFakeApi(context, world, userId);
  const page = await context.newPage();
  await openMaps(page);
  return page;
}

const tab = (page: Page, name: RegExp) => page.getByRole('button', { name });
const sharedBanner = (page: Page, text: RegExp) => page.getByText(text);

test.describe('Follow — parcours suggestion → demande → acceptation (API simulée)', () => {
  test('suggestion, demande, acceptation puis suivi mutuel', async ({ browser }) => {
    // Deux contextes, plusieurs chargements complets de l'app : large marge pour le démarrage à froid de Vite.
    test.setTimeout(240_000);
    const world = new FakeWorld([LEA, KOFI]);

    // 1. Léa voit Kofi en suggestion et le suit.
    const lea = await openAs(browser, world, LEA.id);
    await openFollows(lea);
    await expect(lea.getByText(KOFI.username, { exact: true })).toBeVisible();

    const requestSent = lea.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith(`/api/users/${KOFI.id}/follow`));
    await lea.getByRole('button', { name: 'Suivre', exact: true }).click();
    await requestSent;

    // waitForRequest se résout à l'émission : le journal du faux serveur est rempli un instant plus tard.
    await expect.poll(() => world.callsTo('POST', /\/api\/users\/u-kofi\/follow$/, LEA.id).length).toBe(1);

    // 2. Kofi, de son côté, voit la demande de Léa et l'accepte.
    const kofi = await openAs(browser, world, KOFI.id);
    await openFollows(kofi);
    await tab(kofi, /^Demandes/).click();
    await expect(tab(kofi, /^Demandes\s*1$/)).toBeVisible();
    await expect(kofi.getByText(LEA.username, { exact: true })).toBeVisible();

    const accepted = kofi.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith(`/api/follows/requests/${LEA.id}/accept`));
    await kofi.getByRole('button', { name: 'Confirmer', exact: true }).click();
    await accepted;

    await expect(tab(kofi, /^Demandes$/)).toBeVisible();
    expect(world.statusFor(KOFI.id, LEA.id)).toBe('accepted');

    // 3. Léa recharge : le suivi est devenu mutuel (Kofi sort donc des suggestions).
    await openFollows(lea);
    await expect.poll(() => world.statusFor(LEA.id, KOFI.id)).toBe('accepted');
    expect(world.mutualFollowsOf(LEA.id).map((u) => u.id)).toContain(KOFI.id);
  });

  test('refuser une demande ne crée aucun suivi mutuel', async ({ browser }) => {
    const world = new FakeWorld([LEA, KOFI]);
    world.link(LEA.id, KOFI.id, 'pending');

    const kofi = await openAs(browser, world, KOFI.id);
    await openFollows(kofi);
    await tab(kofi, /^Demandes/).click();
    await expect(kofi.getByText(LEA.username, { exact: true })).toBeVisible();

    const declined = kofi.waitForRequest((r) => r.method() === 'DELETE' && r.url().endsWith(`/api/follows/requests/${LEA.id}`));
    await kofi.getByRole('button', { name: 'Supprimer', exact: true }).click();
    await declined;

    await expect(tab(kofi, /^Demandes$/)).toBeVisible();
    expect(world.mutualFollowsOf(KOFI.id)).toEqual([]);
  });
});

test.describe('Follow — carte People Nearby (API simulée)', () => {
  test('le bandeau « partagé avec N » suit la visibilité (pluriel, inconnus, masqué)', async ({ browser }) => {
    const world = new FakeWorld([LEA, KOFI, AMINA], { [LEA.id]: { visibility: 'nearby' } });
    world.link(LEA.id, KOFI.id, 'accepted');
    world.link(AMINA.id, LEA.id, 'accepted');

    const lea = await openAs(browser, world, LEA.id);
    await expect(sharedBanner(lea, /Ta position est partagée avec 2 personnes et toute personne à proximité/)).toBeVisible();
    // 2 personnes suivies visibles → aucune notice « Personne à proximité pour l'instant ».
    await expect(lea.getByRole('status')).toHaveCount(0);

    // Mode fantôme : plus de bandeau de partage, un badge « invisible ».
    world.settingsOf(LEA.id).ghostMode = true;
    await openMaps(lea);
    await expect(lea.getByText('Mode fantôme · invisible')).toBeVisible();
    await expect(lea.getByText(/Ta position est partagée avec/)).toHaveCount(0);
  });

  test('F7 — localisation refusée : message explicite, aucune écriture, puis réessai réussi', async ({ browser }) => {
    const world = new FakeWorld([LEA, KOFI], { [LEA.id]: { sharingEnabled: false } });
    world.link(LEA.id, KOFI.id, 'accepted');

    const lea = await openAs(browser, world, LEA.id);
    await setGeoMode(lea, 'denied');

    await lea.getByRole('button', { name: 'Activer ma localisation' }).click();
    const alert = lea.getByRole('alert').last();
    await expect(alert).toContainText('Localisation refusée');
    // Un refus du navigateur ne doit rien enregistrer côté serveur.
    expect(world.callsTo('PATCH', /\/api\/location\/settings$/)).toHaveLength(0);
    expect(world.callsTo('PATCH', /\/api\/users\/me\/location$/)).toHaveLength(0);
    expect(world.settingsOf(LEA.id).sharingEnabled).toBe(false);

    // L'utilisateur autorise la localisation puis réessaie.
    await setGeoMode(lea, 'ok');
    await alert.getByRole('button', { name: 'Réessayer' }).click();

    await expect(lea.getByRole('heading', { name: 'Localisation refusée' })).toHaveCount(0);
    await expect(lea.getByRole('button', { name: 'Activer ma localisation' })).toHaveCount(0);
    await expect(sharedBanner(lea, /Ta position est partagée avec 1 personne$/)).toBeVisible();

    // Une seule écriture d'activation ; l'état affiché est relu via GET settings.
    expect(world.callsTo('PATCH', /\/api\/location\/settings$/, LEA.id)).toHaveLength(0);
    expect(world.callsTo('PATCH', /\/api\/users\/me\/location$/, LEA.id)).toHaveLength(1);
    expect(world.callsTo('PATCH', /\/api\/users\/me\/location$/, LEA.id)[0].body).toMatchObject({ latitude: 6.37, longitude: 2.35, enabled: true, consent: true });
  });

  test('F7 — position introuvable ou trop longue : messages distincts', async ({ browser }) => {
    const world = new FakeWorld([LEA], { [LEA.id]: { sharingEnabled: false } });
    const lea = await openAs(browser, world, LEA.id);

    await setGeoMode(lea, 'unavailable');
    await lea.getByRole('button', { name: 'Activer ma localisation' }).click();
    await expect(lea.getByRole('alert').last()).toContainText('Position introuvable');

    await setGeoMode(lea, 'timeout');
    await lea.getByRole('alert').last().getByRole('button', { name: 'Réessayer' }).click();
    await expect(lea.getByRole('alert').last()).toContainText('Localisation trop longue');
  });

  test('F7 — erreur de chargement puis rétablissement', async ({ browser }) => {
    const world = new FakeWorld([LEA, KOFI]);
    world.link(LEA.id, KOFI.id, 'accepted');
    world.nearbyFails = true;

    const lea = await openAs(browser, world, LEA.id);
    const alert = lea.getByRole('alert').last();
    await expect(alert).toContainText('Impossible de charger la carte');
    // Une erreur ne doit pas se faire passer pour un état « aucune personne à
    // proximité ». On cible la notice `role="status"` : un `getByText` large
    // matcherait aussi le paragraphe toujours rendu dans la feuille inférieure.
    await expect(lea.getByRole('status')).toHaveCount(0);

    world.nearbyFails = false;
    await alert.getByRole('button', { name: 'Réessayer' }).click();
    await expect(lea.getByText('Impossible de charger la carte')).toHaveCount(0);
    await expect(sharedBanner(lea, /Ta position est partagée avec 1 personne$/)).toBeVisible();
  });

  test('F7 — état vide : aucune personne à proximité', async ({ browser }) => {
    const world = new FakeWorld([LEA]);
    const lea = await openAs(browser, world, LEA.id);
    await expect(lea.getByRole('status')).toContainText('Personne à proximité');
    await expect(lea.getByRole('heading', { name: /Personne à proximité pour l.instant/ })).toBeVisible();
  });

  test('F4 — audience : choisir des personnes suivies précises met à jour le bandeau', async ({ browser }) => {
    const world = new FakeWorld([LEA, KOFI, AMINA]);
    world.link(LEA.id, KOFI.id, 'accepted');
    world.link(LEA.id, AMINA.id, 'accepted');

    const lea = await openAs(browser, world, LEA.id);
    await expect(sharedBanner(lea, /Ta position est partagée avec 2 personnes$/)).toBeVisible();

    await lea.getByRole('button', { name: 'Position et confidentialité' }).click();
    const audience = lea.getByRole('region', { name: 'Qui voit ma position ?' });
    await expect(audience).toBeVisible();

    // Mode « Ces personnes seulement » : la liste des personnes suivies apparaît, rien n'est coché.
    await audience.getByRole('radio', { name: /Ces personnes seulement/ }).click();
    await expect(audience.getByRole('checkbox')).toHaveCount(2);
    await expect(audience.getByRole('status')).toContainText('personne ne verra ta position');

    await audience.getByRole('checkbox', { name: new RegExp(KOFI.name) }).click();
    await expect(audience.getByRole('checkbox', { name: new RegExp(KOFI.name) })).toHaveAttribute('aria-checked', 'true');
    await expect(audience.getByRole('status')).toHaveCount(0);

    await audience.getByRole('button', { name: 'Enregistrer l’audience' }).click();

    // Mode et liste partent dans un seul appel atomique ; aucun second PATCH settings.
    await expect.poll(() => world.settingsOf(LEA.id).audienceMode).toBe('selected');
    expect(world.callsTo('PUT', /\/api\/location\/audience$/, LEA.id)[0].body).toEqual({ mode: 'selected', userIds: [KOFI.id] });
    expect(world.callsTo('PATCH', /\/api\/location\/settings$/, LEA.id)).toHaveLength(0);
    expect(world.audience.get(LEA.id)).toEqual([KOFI.id]);

    await lea.getByRole('button', { name: 'Fermer' }).click();
    await expect(sharedBanner(lea, /Ta position est partagée avec 1 personne$/)).toBeVisible();
  });
});
