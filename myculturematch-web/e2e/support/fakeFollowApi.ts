import type { BrowserContext, Page } from '@playwright/test';

/**
 * API simulée pour les parcours Follow/Following et la carte People Nearby.
 *
 * Aucun backend, Redis ni Docker : toutes les requêtes `/api/*` du navigateur sont interceptées
 * par `context.route` et servies par un `FakeWorld` en mémoire. Le monde est partagé entre
 * plusieurs contextes navigateur (un par utilisateur), ce qui permet de jouer les deux côtés
 * d'une demande de suivi (expéditeur / destinataire) de façon déterministe.
 *
 * Les chemins et formes de réponse reproduisent les services web :
 * followService.ts, PeopleNearbyMapV2.tsx, LocationAudienceSection.tsx.
 */

export type Visibility = 'nobody' | 'friends' | 'friends_of_friends' | 'nearby' | 'everyone';
export type AudienceMode = 'default' | 'selected' | 'except';

export interface FakeUser {
  id: string;
  name: string;
  username: string;
  bio: string;
  country: string;
  matchScore: number;
  latitude: number;
  longitude: number;
}

export interface FakeSettings {
  sharingEnabled: boolean;
  visibility: Visibility;
  precision: 'approximate' | 'area';
  ghostMode: boolean;
  audienceMode: AudienceMode;
  showDistance: boolean;
  showActiveStatus: boolean;
  expiresAt: string | null;
}

export interface RecordedCall {
  /** Identifiant de l'utilisateur dont le navigateur a émis l'appel. */
  as: string;
  method: string;
  path: string;
  search: string;
  body: unknown;
}

type LinkStatus = 'pending' | 'accepted' | 'declined';
interface Link {
  from: string;
  to: string;
  status: LinkStatus;
}

export const LEA: FakeUser = { id: 'u-lea', name: 'Léa Martin', username: 'lea', bio: 'Musique et cuisine du monde', country: 'France', matchScore: 82, latitude: 48.85, longitude: 2.35 };
export const KOFI: FakeUser = { id: 'u-kofi', name: 'Kofi Mensah', username: 'kofi', bio: 'Tisserand, conteur', country: 'Ghana', matchScore: 91, latitude: 5.6, longitude: -0.19 };
export const AMINA: FakeUser = { id: 'u-amina', name: 'Amina Diallo', username: 'amina', bio: 'Danse et poésie', country: 'Senegal', matchScore: 77, latitude: 14.69, longitude: -17.44 };

const defaultSettings = (over: Partial<FakeSettings> = {}): FakeSettings => ({
  sharingEnabled: true,
  visibility: 'friends',
  precision: 'approximate',
  ghostMode: false,
  audienceMode: 'default',
  showDistance: true,
  showActiveStatus: true,
  expiresAt: null,
  ...over,
});

/** État serveur simulé, partagé par tous les contextes d'un même test. */
export class FakeWorld {
  readonly users = new Map<string, FakeUser>();
  readonly links: Link[] = [];
  readonly settings = new Map<string, FakeSettings>();
  readonly audience = new Map<string, string[]>();
  /** Lieux enregistrés, persistés dans le monde simulé entre rechargements. */
  readonly savedPlaces = new Map<string, string[]>();
  /** Journal de tous les appels interceptés (ordre d'arrivée). */
  readonly calls: RecordedCall[] = [];
  /** Appels `/api/*` non simulés : un test peut vérifier qu'il n'y en a aucun. */
  readonly unmocked: string[] = [];
  /** Quand vrai, GET /api/location/nearby répond 500. */
  nearbyFails = false;

  constructor(users: FakeUser[], settings: Record<string, Partial<FakeSettings>> = {}) {
    for (const u of users) {
      this.users.set(u.id, u);
      this.settings.set(u.id, defaultSettings(settings[u.id]));
    }
  }

  settingsOf(id: string): FakeSettings {
    const s = this.settings.get(id);
    if (!s) throw new Error(`Utilisateur inconnu : ${id}`);
    return s;
  }

  link(from: string, to: string, status: LinkStatus): void {
    this.links.push({ from, to, status });
  }

  private between(a: string, b: string): Link | undefined {
    return this.links.find((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));
  }

  statusFor(a: string, b: string): LinkStatus | null {
    return this.between(a, b)?.status ?? null;
  }

  suggestionsFor(me: string): FakeUser[] {
    return [...this.users.values()].filter((u) => u.id !== me && !this.between(me, u.id));
  }

  incomingFor(me: string): FakeUser[] {
    return this.links.filter((l) => l.to === me && l.status === 'pending').map((l) => this.users.get(l.from)!);
  }

  mutualFollowsOf(me: string): FakeUser[] {
    return this.links
      .filter((l) => l.status === 'accepted' && (l.from === me || l.to === me))
      .map((l) => this.users.get(l.from === me ? l.to : l.from)!);
  }

  respond(me: string, requesterId: string, status: 'accepted' | 'declined'): boolean {
    const link = this.links.find((l) => l.from === requesterId && l.to === me && l.status === 'pending');
    if (!link) return false;
    link.status = status;
    return true;
  }

  /** Calque de computeReach (backend/location.policy.ts) pour les seuls suivis mutuels. */
  reachOf(me: string) {
    const s = this.settingsOf(me);
    if (!s.sharingEnabled || s.ghostMode || s.visibility === 'nobody') {
      return { count: 0, friends: 0, friendsOfFriends: 0, scope: 'none', openToStrangers: false };
    }
    const listed = new Set(this.audience.get(me) ?? []);
    const friends = this.mutualFollowsOf(me).filter((c) => {
      if (s.audienceMode === 'selected') return listed.has(c.id);
      if (s.audienceMode === 'except') return !listed.has(c.id);
      return true;
    }).length;
    const openToStrangers = s.audienceMode !== 'selected' && (s.visibility === 'nearby' || s.visibility === 'everyone');
    return { count: friends, friends, friendsOfFriends: 0, scope: s.visibility, openToStrangers };
  }

  callsTo(method: string, pathPattern: RegExp, as?: string): RecordedCall[] {
    return this.calls.filter((c) => c.method === method && pathPattern.test(c.path) && (as === undefined || c.as === as));
  }
}

const profileOf = (u: FakeUser) => ({
  id: u.id, name: u.name, username: u.username, avatar: null, bio: u.bio, location: null, country: u.country, matchScore: u.matchScore,
});

const personOf = (u: FakeUser) => ({
  id: u.id, name: u.name, username: u.username, avatar: null, bio: u.bio, country: u.country,
  latitude: u.latitude, longitude: u.longitude, distanceLabel: '≈ 5 km', matchScore: u.matchScore,
  isMutualFollow: true, isFriendOfFriend: false, isActive: true,
});

/** PNG 1x1 transparent : sert d'avatar et de tuile pour ne dépendre d'aucun réseau externe. */
const PIXEL_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

export type GeoMode = 'ok' | 'denied' | 'unavailable' | 'timeout';

/** Installe les routes de l'API simulée pour l'utilisateur `me` dans ce contexte navigateur. */
export async function installFakeApi(context: BrowserContext, world: FakeWorld, me: string): Promise<void> {
  const self = world.users.get(me);
  if (!self) throw new Error(`Utilisateur inconnu : ${me}`);

  await context.addInitScript(
    ({ token }) => {
      try { window.localStorage.setItem('mcm.auth.token', token); } catch { /* stockage indisponible */ }
      // Géolocalisation pilotée par le test (window.__geoMode) : refus et succès déterministes,
      // sans dépendre des permissions ni de la position réelle du poste.
      const w = window as unknown as { __geoMode?: string };
      w.__geoMode = 'ok';
      const getCurrentPosition = (ok: (p: unknown) => void, fail?: (e: unknown) => void) => {
        const mode = w.__geoMode ?? 'ok';
        const codes: Record<string, number> = { denied: 1, unavailable: 2, timeout: 3 };
        if (mode === 'ok') ok({ coords: { latitude: 6.37, longitude: 2.35, accuracy: 25 }, timestamp: Date.now() });
        else fail?.({ code: codes[mode] ?? 2, message: mode });
      };
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: { getCurrentPosition, watchPosition: () => 0, clearWatch: () => undefined },
      });
    },
    { token: `e2e-token-${me}` },
  );

  // Aucune ressource externe : avatars générés (dicebear) et tuiles de fond de carte.
  await context.route(/(dicebear\.com|tile\.openstreetmap\.org)/, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL_PNG }),
  );
  // Fond de carte open source (OpenFreeMap) : style minimal sans réseau dans les tests.
  await context.route(/https:\/\/tiles\.openfreemap\.org\//, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e5e7eb' } }] }),
    }),
  );
  // Temps réel : sans serveur Socket.IO, on coupe proprement les tentatives de connexion.
  await context.route('**/socket.io/**', (route) => route.abort());

  await context.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();
      let body: unknown;
      try { body = req.postDataJSON(); } catch { body = undefined; }
      world.calls.push({ as: me, method, path, search: url.search, body });

      const json = (data: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
      const is = (m: string, re: RegExp) => method === m && re.test(path);
      const idIn = (re: RegExp) => decodeURIComponent(re.exec(path)![1]);

      if (is('GET', /^\/api\/auth\/session$/)) {
        return json({ token: `e2e-token-${me}`, user: { id: self.id, email: `${self.username}@e2e.local`, name: self.name, username: self.username, avatar: null, emailVerified: true, role: 'user', bannedAt: null } });
      }
      if (is('GET', /^\/api\/users\/me$/)) {
        return json({ id: self.id, name: self.name, username: self.username, avatar: null, location: '', country: self.country, level: 1, tribes: [], role: 'user' });
      }

      // --- Follows (onglet Follows) ---
      const followUser = (u: FakeUser) => ({
        id: u.id, name: u.name, username: u.username, avatar: null,
        isPrivate: false, myFollowStatus: 'NONE' as const,
        mutualCount: 0, mutualUsername: null, reason: 'Valeurs communes',
        createdAt: '2026-01-01T10:00:00.000Z',
      });
      /** Suggestion : miroir du DTO public du ranking (score, signaux, raisons). */
      const suggestionUser = (u: FakeUser) => ({
        ...followUser(u),
        score: 0.75,
        signals: {
          interest: 0.8, culture: 0.4, language: null, community: 0,
          graph: 0, geo: null, activity: 0.2, communication: null,
          completeness: 1, sharedValues: 1, sharedLanguages: 0, sharedTribes: 0,
        },
        reasons: ['Valeurs communes'],
      });
      if (is('GET', /^\/api\/follows\/suggestions$/)) {
        return json({ suggestions: world.suggestionsFor(me).map(suggestionUser) });
      }
      if (is('GET', /^\/api\/follows\/requests$/)) {
        const requests = world.incomingFor(me).map(followUser);
        return json({ requests, count: requests.length, avatars: [] });
      }
      if (is('POST', /^\/api\/follows\/requests\/([^/]+)\/accept$/)) {
        const ok = world.respond(me, idIn(/^\/api\/follows\/requests\/([^/]+)\/accept$/), 'accepted');
        return ok ? json({ success: true }) : json({ error: { code: 'NOT_FOUND', message: 'Demande introuvable' } }, 404);
      }
      if (is('DELETE', /^\/api\/follows\/requests\/([^/]+)$/)) {
        const ok = world.respond(me, idIn(/^\/api\/follows\/requests\/([^/]+)$/), 'declined');
        return ok ? json({ success: true }) : json({ error: { code: 'NOT_FOUND', message: 'Demande introuvable' } }, 404);
      }
      if (is('GET', /^\/api\/follows\/status\/([^/]+)$/)) {
        return json({ status: world.statusFor(me, idIn(/^\/api\/follows\/status\/([^/]+)$/)) === 'accepted' ? 'ACCEPTED' : 'NONE', isFollowingMe: false, isPrivate: false });
      }
      if (is('GET', /^\/api\/follows\/following\/([^/]+)$/)) {
        const target = idIn(/^\/api\/follows\/following\/([^/]+)$/);
        return json({ items: world.mutualFollowsOf(target).map(followUser), nextCursor: null });
      }
      if (is('GET', /^\/api\/follows\/followers\/([^/]+)$/)) {
        const target = idIn(/^\/api\/follows\/followers\/([^/]+)$/);
        return json({ items: world.mutualFollowsOf(target).map(followUser), nextCursor: null });
      }
      if (is('POST', /^\/api\/users\/([^/]+)\/follow$/)) {
        const target = idIn(/^\/api\/users\/([^/]+)\/follow$/);
        world.link(me, target, 'pending');
        return json({ status: 'PENDING', following: false });
      }
      if (is('POST', /^\/api\/follows\/suggestions\/([^/]+)\/dismiss$/)) return json({ success: true });
      if (is('DELETE', /^\/api\/users\/([^/]+)\/follow$/)) return json({ status: 'NONE', following: false });
      if (is('PATCH', /^\/api\/follows\/me\/privacy$/)) return json({ isPrivate: (body as { isPrivate?: boolean })?.isPrivate ?? false, promoted: 0 });

      // --- Localisation ---
      if (is('GET', /^\/api\/location\/settings$/)) return json({ success: true, settings: world.settingsOf(me) });
      if (is('PATCH', /^\/api\/location\/settings$/)) {
        Object.assign(world.settingsOf(me), body as Partial<FakeSettings>);
        return json({ success: true, settings: world.settingsOf(me) });
      }
      // Le backend unifie l'activation dans cette seule écriture : le front ne fait plus de second PATCH settings.
      if (is('PATCH', /^\/api\/users\/me\/location$/)) {
        if ((body as { enabled?: boolean } | undefined)?.enabled) {
          Object.assign(world.settingsOf(me), { sharingEnabled: true, ghostMode: false });
        }
        return json({ success: true });
      }
      if (is('GET', /^\/api\/location\/reach$/)) return json(world.reachOf(me));
      if (is('GET', /^\/api\/location\/stories/)) return json({ stories: [] });
      if (is('GET', /^\/api\/location\/notes/)) return json({ notes: [] });
      if (is('POST', /^\/api\/location\/notes$/)) {
        const note = body as { text: string; latitude: number; longitude: number };
        return json({ id: 'note-e2e', userId: me, author: { id: me, name: self.name, username: self.username, avatar: null }, text: note.text, latitude: note.latitude, longitude: note.longitude, createdAt: '2026-01-01T10:00:00.000Z', expiresAt: '2026-01-02T10:00:00.000Z' }, 201);
      }
      if (is('DELETE', /^\/api\/location\/notes\/([^/]+)$/)) return json({ success: true });
      if (is('GET', /^\/api\/places\/saved$/)) {
        const places = (world.savedPlaces.get(me) ?? []).map((id) => ({ id, name: `Lieu ${id}`, category: 'other', description: null, country: null, latitude: 0, longitude: 0 }));
        return json({ places });
      }
      if (is('POST', /^\/api\/places\/saved$/)) {
        const ids = world.savedPlaces.get(me) ?? [];
        const { placeId } = (body ?? {}) as { placeId?: string };
        if (placeId && !ids.includes(placeId)) ids.push(placeId);
        world.savedPlaces.set(me, ids);
        return json({ success: true });
      }
      if (is('DELETE', /^\/api\/places\/saved\/([^/]+)$/)) {
        const id = idIn(/^\/api\/places\/saved\/([^/]+)$/);
        world.savedPlaces.set(me, (world.savedPlaces.get(me) ?? []).filter((x) => x !== id));
        return json({ success: true });
      }
      if (is('GET', /^\/api\/places/)) return json({ places: [] });
      if (is('POST', /^\/api\/stories\/([^/]+)\/view$/)) return json({ success: true });
      if (is('GET', /^\/api\/location\/nearby$/)) {
        if (world.nearbyFails) return json({ error: { code: 'INTERNAL', message: 'Erreur serveur simulée' } }, 500);
        return json({ success: true, people: world.mutualFollowsOf(me).map(personOf) });
      }
      if (is('GET', /^\/api\/location\/audience$/)) {
        const ids = world.audience.get(me) ?? [];
        return json({ success: true, mode: world.settingsOf(me).audienceMode, members: ids.map((id) => profileOf(world.users.get(id)!)) });
      }
      // Écriture atomique mode + liste : un seul appel, état relu dans la réponse.
      if (is('PUT', /^\/api\/location\/audience$/)) {
        const { mode, userIds } = body as { mode: AudienceMode; userIds: string[] };
        world.settingsOf(me).audienceMode = mode;
        world.audience.set(me, userIds);
        return json({ settings: world.settingsOf(me), audience: { members: userIds.map((id) => profileOf(world.users.get(id)!)) } });
      }

      world.unmocked.push(`${method} ${path}`);
      return json({ error: { code: 'NOT_MOCKED', message: `${method} ${path} non simulé` } }, 404);
    },
  );
}

/** Ouvre l'app en tant que `me` (contexte déjà équipé par installFakeApi) sur la page Follows. */
export async function openFollows(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Follows' }).first().click();
  await page.getByRole('button', { name: /^Demandes/ }).waitFor({ timeout: 20_000 });
}

/** Ouvre l'app sur la carte People Nearby (onglet Maps). */
export async function openMaps(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Maps' }).first().click();
  await page.getByRole('button', { name: 'Position et confidentialité' }).waitFor({ timeout: 20_000 });
}

/** Change le résultat de la géolocalisation simulée (effet immédiat au prochain getCurrentPosition). */
export async function setGeoMode(page: Page, mode: GeoMode): Promise<void> {
  await page.evaluate((m) => { (window as unknown as { __geoMode: string }).__geoMode = m; }, mode);
}
