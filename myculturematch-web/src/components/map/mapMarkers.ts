import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { safeImageUrl } from '@/src/lib/safeUrl';
import { diffMarkerKeys } from '@/src/lib/markerDiff';

/** Initiales (2 lettres max) d'un nom affiché. */
export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

interface MarkerPerson {
  name: string;
  avatar: string | null;
  isActive: boolean;
}

/**
 * Marqueur d'une personne, construit uniquement avec des nœuds DOM (jamais de innerHTML) :
 * un avatar venant du serveur ne peut pas sortir de l'attribut `src`.
 */
/** Dégradé d'anneau « story » Instagram. */
export const STORY_RING = 'conic-gradient(from 180deg, #f9ce34, #ee2a7b, #6228d7, #f9ce34)';

/** Marqueur Instagram : avatar cerclé, pastille d'activité et étiquette avec le nom. */
export function buildPersonMarker(person: MarkerPerson): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'relative flex flex-col items-center';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'relative h-14 w-14 shrink-0 rounded-full p-[2.5px] shadow-xl hover:brightness-95';
  button.style.background = STORY_RING;
  button.setAttribute('aria-label', `${person.name}${person.isActive ? ' (actif·ve)' : ''}`);

  const inner = document.createElement('span');
  inner.className = 'block h-full w-full rounded-full bg-white p-[2px] dark:bg-zinc-950';
  const avatar = safeImageUrl(person.avatar);
  if (avatar) {
    const img = document.createElement('img');
    img.src = avatar;
    img.alt = '';
    img.className = 'h-full w-full rounded-full object-cover';
    inner.appendChild(img);
  } else {
    const span = document.createElement('span');
    span.className = 'grid h-full w-full place-items-center rounded-full bg-zinc-900 text-xs font-black text-white';
    span.textContent = initials(person.name);
    inner.appendChild(span);
  }
  button.appendChild(inner);
  if (person.isActive) {
    const dot = document.createElement('i');
    dot.className = 'absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500';
    button.appendChild(dot);
  }
  wrap.appendChild(button);

  const label = document.createElement('span');
  label.className = 'mt-1 max-w-[110px] truncate rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-zinc-900 shadow dark:bg-zinc-950/95 dark:text-white';
  label.textContent = `${person.name.split(' ')[0]} · ${person.isActive ? 'maintenant' : 'à proximité'}`;
  wrap.appendChild(label);
  return wrap;
}

export interface MarkerCheckin {
  name: string;
  avatar: string | null;
  note: string | null;
  isSelf?: boolean;
  /** Ami mutuel : anneau bleu plein, distinct de l'anneau dégradé des autres présences. */
  isFriend?: boolean;
  isCloseFriendsOnly?: boolean;
  expiresAt?: string;
}

/** Marqueur de check-in : avatar + mot tronqué, clic → fiche. Aucun innerHTML. */
export function buildCheckinMarker(checkin: MarkerCheckin): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'relative flex max-w-[150px] flex-col items-center';

  const button = document.createElement('button');
  button.type = 'button';
  const note = checkin.note?.trim();
  const word = note ? (note.length > 40 ? `${note.slice(0, 39)}…` : note) : checkin.name.split(' ')[0] || 'Présence';
  button.setAttribute('aria-label', `Présence de ${checkin.name}${checkin.isFriend && !checkin.isSelf ? ' (ami)' : ''}${checkin.isCloseFriendsOnly && !checkin.isSelf ? ' (ami proche)' : ''}${note ? ` : ${note}` : ''}`);
  button.className = 'relative h-12 w-12 shrink-0 rounded-full p-[2.5px] shadow-xl hover:brightness-95';
  button.style.background = checkin.isSelf ? '#18181b' : checkin.isCloseFriendsOnly ? '#10b981' : checkin.isFriend ? '#0095F6' : STORY_RING;

  const inner = document.createElement('span');
  inner.className = 'block h-full w-full rounded-full bg-white p-[2px] dark:bg-zinc-950';
  const avatar = safeImageUrl(checkin.avatar);
  if (avatar) {
    const img = document.createElement('img');
    img.alt = '';
    img.className = 'h-full w-full rounded-full object-cover';
    img.addEventListener('error', () => {
      const span = document.createElement('span');
      span.className = 'grid h-full w-full place-items-center rounded-full bg-zinc-900 text-[11px] font-black text-white';
      span.textContent = initials(checkin.name);
      img.replaceWith(span);
    }, { once: true });
    img.src = avatar;
    inner.appendChild(img);
  } else {
    const span = document.createElement('span');
    span.className = 'grid h-full w-full place-items-center rounded-full bg-zinc-900 text-[11px] font-black text-white';
    span.textContent = initials(checkin.name);
    inner.appendChild(span);
  }
  button.appendChild(inner);
  wrap.appendChild(button);

  const label = document.createElement('span');
  label.className = 'mt-1 max-w-[150px] rounded-full bg-white/95 px-2 py-0.5 text-center text-[10px] font-bold leading-tight text-zinc-900 shadow dark:bg-zinc-950/95 dark:text-white';
  label.textContent = word;
  wrap.appendChild(label);
  return wrap;
}

export interface WantedMarker {
  key: string;
  lngLat: [number, number];
  build: () => HTMLElement;
  /**
   * Branché via l'API MapLibre `marker.on('click')`, pas via un onclick DOM (personnes, groupes).
   * Optionnel : les marqueurs de story et de lieu gèrent encore le clic sur leur bouton.
   */
  onClick?: () => void;
  /** Survol desktop uniquement (bulle de discussion) : branchés sur l'élément du marqueur. */
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

/** Aligne les marqueurs affichés sur la liste voulue : retire les disparus, crée les nouveaux, garde les autres. */
export function syncMarkers(map: MapLibreMap, store: Map<string, Marker>, wanted: WantedMarker[]): void {
  const { add, remove } = diffMarkerKeys(store.keys(), wanted.map((w) => w.key));
  for (const key of remove) {
    store.get(key)?.remove();
    store.delete(key);
  }
  const toAdd = new Set(add);
  for (const w of wanted) {
    if (!toAdd.has(w.key)) continue;
    const marker = new maplibregl.Marker({ element: w.build() }).setLngLat(w.lngLat).addTo(map);
    if (w.onClick) marker.on('click', w.onClick);
    if (w.onMouseEnter) marker.getElement().addEventListener('mouseenter', w.onMouseEnter);
    if (w.onMouseLeave) marker.getElement().addEventListener('mouseleave', w.onMouseLeave);
    store.set(w.key, marker);
  }
}

export function clearMarkers(store: Map<string, Marker>): void {
  store.forEach((m) => m.remove());
  store.clear();
}

export function buildClusterMarker(count: number): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'w-12 h-12 rounded-full bg-zinc-950 text-white font-black text-xs border-2 border-white shadow-2xl hover:brightness-95';
  button.textContent = count > 99 ? '99+' : String(count);
  button.setAttribute('aria-label', `${count} personnes : zoomer sur ce groupe`);
  return button;
}

interface MarkerStory {
  name: string;
  avatar: string | null;
  placeLabel: string | null;
  viewed: boolean;
}

export function buildStoryMarker(story: MarkerStory): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', `Story de ${story.name}${story.placeLabel ? ' · ' + story.placeLabel : ''}`);
  b.className = `relative h-12 w-12 rounded-full p-[3px] shadow-2xl hover:brightness-95 ${story.viewed ? '' : 'bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600'}`;
  if (!story.viewed) b.style.background = STORY_RING;
  const inner = document.createElement('span');
  inner.className = 'block w-full h-full rounded-full overflow-hidden bg-white border-2 border-white flex items-center justify-center text-[10px] font-black';
  const avatar = safeImageUrl(story.avatar);
  if (avatar) {
    const img = document.createElement('img');
    img.src = avatar;
    img.alt = '';
    img.className = 'w-full h-full object-cover';
    inner.appendChild(img);
  } else {
    inner.textContent = initials(story.name);
  }
  b.appendChild(inner);
  return b;
}

export function buildPlaceMarker(label: string, icon: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'relative flex max-w-[130px] flex-col items-center';
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.className = 'grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-zinc-900 bg-white text-base leading-none shadow-xl hover:brightness-95';
  b.textContent = icon;
  wrap.appendChild(b);
  const text = document.createElement('span');
  text.className = 'mt-0.5 w-full truncate rounded-full bg-white/90 px-1.5 text-center text-[10px] font-bold text-zinc-800 dark:bg-zinc-950/90 dark:text-zinc-100';
  text.textContent = label;
  wrap.appendChild(text);
  return wrap;
}
