import type { MapPlace } from '@/src/types/place';
import { api } from './api';

/** Accepte les formes de réponse de l'API sans imposer de nom de clé au contrat. */
type SavedPlacesPayload = MapPlace[] | {
  places?: MapPlace[];
  saved?: MapPlace[];
  savedPlaces?: MapPlace[];
  items?: MapPlace[];
};

const asList = (payload: SavedPlacesPayload): MapPlace[] => {
  if (Array.isArray(payload)) return payload;
  return payload.places ?? payload.saved ?? payload.savedPlaces ?? payload.items ?? [];
};

/** Lieux enregistrés : persistance serveur, indépendante de la zone affichée sur la carte. */
export const savedPlacesService = {
  async list(): Promise<MapPlace[]> {
    return asList(await api.get<SavedPlacesPayload>('/api/places/saved'));
  },
  add(placeId: string) {
    return api.post('/api/places/saved', { placeId });
  },
  remove(placeId: string) {
    return api.delete(`/api/places/saved/${encodeURIComponent(placeId)}`);
  },
};
