import { api } from './api';

export interface CultureCard {
  id: string;
  title: string;
  category: 'tradition' | 'cuisine' | 'musique' | 'langue' | 'histoire' | 'patrimoine';
  content: string;
  source?: string;
  imageUrl?: string;
}

export async function listCultureCards(category?: string, limit = 20): Promise<CultureCard[]> {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  params.set('limit', String(limit));
  const res = await api.get<{ cards: CultureCard[] }>(`/api/culture-cards?${params}`);
  return res.cards;
}
