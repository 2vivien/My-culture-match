import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';

/**
 * Routeur SPA avec de vraies URLs (History API) : /profil/:id, /community/:id,
 * /post/:id, /explore, /love… Aucun '#' dans l'adresse.
 * Les stores restent la source de vérité ; l'URL se synchronise dans les deux sens.
 */

const TAB_SEGMENTS: Record<string, string> = {
  Home: '',
  Feed: '',
  Popular: 'popular',
  New: 'new',
  Explore: 'explore',
  Search: 'search',
  Friends: 'friends',
  Love: 'love',
  FlagWars: 'games/flag-war',
  LoveRequests: 'love/requests',
  Maps: 'maps',
  Tribu: 'community',
  CommunitiesManage: 'communities/manage',
  CommunityManage: 'community/manage',
  TribuSettings: 'community/settings',
  Profil: 'profil',
  Messages: 'messages',
  Create: 'create',
  PostDetail: 'post',
  Settings: 'settings',
  Notifications: 'notifications',
  Follows: 'follows',
  About: 'about',
  Docs: 'docs',
  Admin: 'admin',
};

const SEGMENT_TO_TAB: Record<string, string> = Object.fromEntries(
  Object.entries(TAB_SEGMENTS).map(([tab, seg]) => [seg, tab]),
);

/**
 * #342 — `/partage/:token` est une page publique standalone : elle ne correspond à aucun
 * onglet et ne doit donc jamais écrire dans les stores ni être réécrite par `syncFromStores`.
 */
const PUBLIC_SHARE_SEGMENT = 'partage';

export function isPublicSharePath(pathname: string = window.location.pathname): boolean {
  const first = pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
  return first === PUBLIC_SHARE_SEGMENT;
}

/**
 * DOC-002 — pages documentaires publiques autonomes (/confidentialite, /conditions…),
 * même statut que /partage : consultables sans compte, jamais synchronisées avec les stores.
 */
export const PUBLIC_DOC_SEGMENTS = ['confidentialite', 'conditions', 'regles'] as const;
export type PublicDocSection = (typeof PUBLIC_DOC_SEGMENTS)[number];

export function getPublicDocsSection(pathname: string = window.location.pathname): PublicDocSection | null {
  const first = pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
  return (PUBLIC_DOC_SEGMENTS as readonly string[]).includes(first) ? (first as PublicDocSection) : null;
}

export function isPublicDocsPath(pathname?: string): boolean {
  return getPublicDocsSection(pathname) !== null;
}

/** Extrait le token brut de l'URL (le seul endroit, avec le GET public, où il apparaît). */
export function getPublicShareToken(pathname: string = window.location.pathname): string | null {
  if (!isPublicSharePath(pathname)) return null;
  const token = pathname.replace(/^\/+|\/+$/g, '').split('/')[1];
  if (!token) return ''; // lien sans token : la page publique affichera l'erreur uniforme
  try {
    return decodeURIComponent(token);
  } catch {
    return ''; // encodage invalide : jamais d'exception, jamais de donnée affichée
  }
}

/** Construit le chemin pour un onglet (+ id optionnel : profil/tribu/post). */
export function buildPath(tab: string, id?: string | null): string {
  const seg = TAB_SEGMENTS[tab] ?? tab.toLowerCase();
  if (tab === 'Profil' && id && id !== 'user-current') return `/profil/${id}`;
  if (tab === 'Tribu' && id) return `/community/${id}`;
  if (tab === 'PostDetail' && id) return `/post/${id}`;
  return seg ? `/${seg}` : '/';
}

/** Compatibilité : ancien nom, même valeur (sans '#'). */
export const buildHash = buildPath;

/** Applique l'état courant des stores à l'URL (sans boucle ni nouvel entrée). */
function syncFromStores() {
  if (isPublicSharePath() || isPublicDocsPath()) return; // ne pas écraser l'URL publique
  const { activeTab } = useUIStore.getState();
  const { selectedProfileUserId, selectedTribeId, selectedPostId } = useAppStore.getState();
  let id: string | null | undefined;
  if (activeTab === 'Profil') id = selectedProfileUserId;
  else if (activeTab === 'Tribu') id = selectedTribeId;
  else if (activeTab === 'PostDetail') id = selectedPostId;
  const target = buildPath(activeTab, id);
  if (window.location.pathname !== target) {
    window.history.replaceState(null, '', target);
  }
}

/** DOC-002 : ouvre une section documentaire dans l'onglet Docs (sans rechargement), URL sur le segment de la section. */
export function openDocsSection(section: PublicDocSection): void {
  useUIStore.getState().setDocsSection(section);
  navigate('Docs');
  if (window.location.pathname !== `/${section}`) window.history.replaceState(null, '', `/${section}`);
}

/** Navigation explicite (lien cliqué) : pousse une entrée dans l'historique. */
export function navigate(tab: string, id?: string | null): void {
  const target = buildPath(tab, id);
  if (window.location.pathname !== target) {
    window.history.pushState(null, '', target);
  }
  applyRoute();
}

/** Lit l'URL courante et pousse l'état correspondant dans les stores. */
export function applyRoute() {
  if (isPublicSharePath()) return; // route publique gérée par un composant standalone
  const docSection = getPublicDocsSection();
  if (docSection) {
    useUIStore.getState().setDocsSection(docSection);
    useUIStore.getState().setActiveTab('Docs');
    return;
  }
  const raw = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const [seg, id] = raw.split('/');
  // Les routes à deux segments (communities/manage, community/manage, …) sont
  // résolues en entier avant de tomber sur le premier segment seul.
  const tab = SEGMENT_TO_TAB[raw] ?? SEGMENT_TO_TAB[seg ?? ''] ?? (seg === undefined || seg === '' ? 'Home' : null);

  if (seg === 'love' && id === 'requests') {
    useUIStore.getState().setActiveTab('LoveRequests');
    return;
  }
  if (tab === 'Profil' && id) {
    useAppStore.getState().setSelectedProfileUserId(id);
    useUIStore.getState().setActiveTab('Profil');
    return;
  }
  if (tab === 'Tribu' && id) {
    useAppStore.getState().setSelectedTribeId(id);
    useUIStore.getState().setActiveTab('Tribu');
    return;
  }
  if (tab === 'PostDetail' && id) {
    useAppStore.getState().setSelectedPostId(id);
    useUIStore.getState().setActiveTab('PostDetail');
    return;
  }
  if (tab === 'TribuSettings') {
    useUIStore.getState().setActiveTab('TribuSettings');
    return;
  }
  if (tab) {
    useUIStore.getState().setActiveTab(tab);
    if (tab === 'Profil') useAppStore.getState().setSelectedProfileUserId('user-current');
  }
}

/** Compatibilité : ancien nom public. */
export const applyHash = applyRoute;

/** Active le routeur : deep-link initial, back/forward et synchro stores. */
export function startRouter() {
  applyRoute();
  window.addEventListener('popstate', applyRoute);

  useUIStore.subscribe((state, prev) => {
    if (state.activeTab !== prev.activeTab) syncFromStores();
  });
  useAppStore.subscribe((state, prev) => {
    if (
      state.selectedProfileUserId !== prev.selectedProfileUserId ||
      state.selectedTribeId !== prev.selectedTribeId ||
      state.selectedPostId !== prev.selectedPostId
    ) {
      syncFromStores();
    }
  });
}

export { syncFromStores };
