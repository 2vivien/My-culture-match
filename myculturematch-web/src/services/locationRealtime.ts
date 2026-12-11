import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from './auth.token';
import { api } from './api';

let socket: Socket | null = null;

/** Doit rester cohérent avec POSITION_FRESHNESS_MS backend : au-delà, le serveur masque la position. */
const POSITION_FRESHNESS_MS = 5 * 60 * 1000;

function socketUrl(): string {
  const explicit = import.meta.env.VITE_API_URL as string | undefined;
  if (explicit) return explicit.replace(/\/api\/?$/, '');
  return window.location.origin;
}

/** Heartbeat 60 s + realtime, uniquement si la personne a activé le partage. */
export function startLocationHeartbeat(onRefresh: () => void, onFreshnessChange?: (stale: boolean) => void): () => void {
  if (!getAuthToken() || typeof navigator === 'undefined' || !navigator.geolocation) return () => undefined;
  let alive = true;
  let lastSuccessAt = Date.now();
  let stale = false;
  // On ne notifie que sur bascule : un simple échec ponctuel ne change rien tant que le seuil n'est pas franchi.
  const evaluateFreshness = () => {
    if (!alive) return;
    const next = Date.now() - lastSuccessAt >= POSITION_FRESHNESS_MS;
    if (next !== stale) {
      stale = next;
      onFreshnessChange?.(next);
    }
  };
  const tick = () => {
    // Évalué avant la géoloc : un POST bloqué ne doit pas masquer l'état périmé indéfiniment.
    evaluateFreshness();
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!alive) return;
        void api.post('/api/location/heartbeat', { latitude: pos.coords.latitude, longitude: pos.coords.longitude })
          .then(() => { lastSuccessAt = Date.now(); evaluateFreshness(); onRefresh(); })
          .catch(() => evaluateFreshness());
      },
      () => evaluateFreshness(),
      { maximumAge: 60_000, timeout: 10_000 },
    );
  };
  tick();
  const timer = setInterval(tick, 60_000);
  const stopRealtime = connectLocationRealtime(onRefresh);
  return () => { alive = false; clearInterval(timer); stopRealtime(); };
}

export function connectLocationRealtime(onRefresh: () => void): () => void {
  const token = getAuthToken();
  if (!token) return () => undefined;

  socket?.disconnect();
  socket = io(socketUrl(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    withCredentials: true,
  });

  socket.on('location:nearby:update', onRefresh);
  return () => {
    socket?.off('location:nearby:update', onRefresh);
    socket?.disconnect();
    socket = null;
  };
}

/**
 * Vérifié sur `backend/src/modules/location/map-checkins.realtime.ts` (CHECKIN_EVENT) : même nom.
 * Connexion dédiée (socket local) pour ne pas perturber le realtime Nearby existant.
 */
export const CHECKINS_REALTIME_EVENT = 'location:checkins:update';

export function connectCheckinsRealtime(onRefresh: () => void): () => void {
  const token = getAuthToken();
  if (!token) return () => undefined;
  const checkinsSocket = io(socketUrl(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    withCredentials: true,
  });
  checkinsSocket.on(CHECKINS_REALTIME_EVENT, onRefresh);
  return () => {
    checkinsSocket.off(CHECKINS_REALTIME_EVENT, onRefresh);
    checkinsSocket.disconnect();
  };
}
