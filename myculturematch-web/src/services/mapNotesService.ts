import { api } from './api';

export interface MapNote {
  id: string;
  userId: string;
  author: { id: string; name: string; username: string; avatar: string | null };
  text: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  expiresAt: string;
}

export const mapNotesService = {
  list(latitude?: number, longitude?: number) {
    const q = latitude !== undefined && longitude !== undefined ? `?lat=${latitude}&lon=${longitude}` : '';
    return api.get<{ notes: MapNote[] }>(`/api/location/notes${q}`);
  },
  create(input: { text: string; latitude: number; longitude: number }) {
    return api.post<MapNote>('/api/location/notes', input);
  },
  remove(id: string) {
    return api.delete<{ success: true }>(`/api/location/notes/${id}`);
  },
};
