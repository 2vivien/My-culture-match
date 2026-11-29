import { cultureCardSchema, type CultureCard } from './culture-cards.schemas';

const SEED_CARDS: CultureCard[] = [
  { id: 'cc-1', title: 'Le thé à la menthe au Maroc', category: 'tradition', content: 'Le thé à la menthe est un symbole d’hospitalité au Maroc, servi trois fois avec une saveur qui change à chaque versement.', source: 'Culture marocaine' },
  { id: 'cc-2', title: 'Le jollof rice', category: 'cuisine', content: 'Plat emblématique d’Afrique de l’Ouest, le jollof rice est au cœur de débats amicaux entre pays (Sénégal, Nigeria, Ghana).', source: 'Cuisine ouest-africaine' },
  { id: 'cc-3', title: 'L’afrobeat', category: 'musique', content: 'Né au Nigeria dans les années 70, l’afrobeat mêle jazz, funk et rythmes ouest-africains. Fela Kuti en est le pionnier.', source: 'Musique africaine' },
  { id: 'cc-4', title: 'Le wolof et le français au Sénégal', category: 'langue', content: 'Au Sénégal, le wolof est la langue véhiculaire la plus parlée, coexistant avec le français officiel.', source: 'Linguistique' },
  { id: 'cc-5', title: 'Les griots', category: 'patrimoine', content: 'Les griots sont les gardiens de la mémoire orale en Afrique de l’Ouest : ils transmettent l’histoire, la généalogie et la musique.', source: 'Patrimoine oral' },
  { id: 'cc-6', title: 'L’indépendance du Sénégal', category: 'histoire', content: 'Le Sénégal accède à l’indépendance le 4 avril 1960. Léopold Sédar Senghor en devient le premier président.', source: 'Histoire' },
];

export function listCultureCards(category?: string, limit = 20): CultureCard[] {
  const filtered = category ? SEED_CARDS.filter((c) => c.category === category) : SEED_CARDS;
  return filtered.slice(0, limit).map((c) => cultureCardSchema.parse(c));
}
