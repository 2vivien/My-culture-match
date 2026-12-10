import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from './auth.token';
import { api } from './api';

let socket: Socket | null = null;

function socketUrl(): string {
  const explicit = import.meta.env.VITE_API_URL as string | undefined;
  if (explicit) return explicit.replace(/\/api\/?$/, '');
  return window.location.origin;
}

/** Heartbeat 60 s + realtime, uniquement si la personne a activé le partage. */
export function startLocationHeartbeat(onRefresh: () => void): () => void {
  if (!getAuthToken() || typeof navigator === 'undefined' || !navigator.geolocation) return () => undefined;
  let alive = true;
  const tick = () => navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (!alive) return;
      void api.post('/api/location/heartbeat', { latitude: pos.coords.latitude, longitude: pos.coords.longitude })
        .then(onRefresh).catch(() => undefined);
    },
    () => undefined,
    { maximumAge: 60_000, timeout: 10_000 },
  );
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
