import { describe, expect, it } from 'vitest';
import { mapKeywordsToLifestyle } from '../../../src/modules/love/love.keywords';

describe('mapKeywordsToLifestyle (#336)', () => {
  it('traduit le vocabulaire fermé, dédupliqué dans l’ordre d’entrée', () => {
    expect(mapKeywordsToLifestyle(['voyage', 'musique', 'sport'])).toEqual(['travel', 'music', 'sport']);
    expect(mapKeywordsToLifestyle(['voyager', 'voyage'])).toEqual(['travel']);
    expect(mapKeywordsToLifestyle(['lecture', 'cuisine', 'famille', 'culture'])).toEqual(['reading', 'cooking', 'family', 'culture']);
  });

  it('normalise casse et accents', () => {
    expect(mapKeywordsToLifestyle(['Cuisine', 'MUSIQUE'])).toEqual(['cooking', 'music']);
  });

  it('ignore volontairement ouvert/aventure/spirituel et tout mot hors mapping', () => {
    expect(mapKeywordsToLifestyle(['ouvert', 'ouverte', 'aventure', 'spirituel', 'astronomie'])).toEqual([]);
  });

  it('absent ou vide = aucun signal', () => {
    expect(mapKeywordsToLifestyle(undefined)).toEqual([]);
    expect(mapKeywordsToLifestyle([])).toEqual([]);
  });
});
