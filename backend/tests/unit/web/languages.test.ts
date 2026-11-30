import { describe, expect, it } from 'vitest';
import { getAllLanguageOptions, POPULAR_LANGUAGES } from '../../../../myculturematch-web/src/lib/languages';

describe('langues ISO 639-3', () => {
  it('couvre toutes les langues vivantes du monde', () => {
    const options = getAllLanguageOptions();
    expect(options.length).toBeGreaterThan(6900);
    const labels = options.map((o) => o.label);
    for (const expected of ['Fon', 'Wolof', 'Bambara', 'Soninké', 'Peul', 'Yoruba', 'Igbo', 'Haoussa', 'Éwé', 'Lingala', 'Moore', 'Swahili', 'Zoulou']) {
      expect(labels).toContain(expected);
    }
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('garde les langues sans code ISO dans la liste', () => {
    const labels = getAllLanguageOptions().map((o) => o.label);
    expect(labels).toContain('Bamiléké');
    expect(labels).toContain('Créole antillais');
    expect(labels).toContain('Créole haïtien');
  });

  it('épingle les langues populaires demandées', () => {
    expect(POPULAR_LANGUAGES).toHaveLength(24);
    expect(POPULAR_LANGUAGES[0]?.label).toBe('Français');
    expect(POPULAR_LANGUAGES.map((l) => l.label)).toContain('Moore');
  });
});
