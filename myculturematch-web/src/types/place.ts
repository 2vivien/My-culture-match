/** Lieu complet tel que renvoyé par l'API (recherche par zone ou lieux enregistrés). */
export interface MapPlace {
  id: string;
  name: string;
  category: string;
  description: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
}
