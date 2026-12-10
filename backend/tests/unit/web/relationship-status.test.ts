import { describe, expect, it } from 'vitest';
import {
  RELATIONSHIP_STATUS_OPTIONS,
  hasSituationDetails,
  relationshipStatusLabel,
  situationAllowsLink,
  situationDetailsOf,
  situationNeedsPartner,
} from '../../../../myculturematch-web/src/lib/relationship-status';

describe('options Situation amoureuse', () => {
  it('propose exactement les 11 situations officielles', () => {
    expect(RELATIONSHIP_STATUS_OPTIONS.map((option) => option.id)).toEqual([
      'celibataire', 'en_couple', 'fiance', 'marie', 'union_civile', 'concubinage',
      'union_libre', 'complique', 'separe', 'divorce', 'veuf',
    ]);
    expect(relationshipStatusLabel('veuf')).toBe('Veuf / Veuve');
    expect(relationshipStatusLabel('Stable')).toBe('Stable');
  });

  it('n’affiche les champs que pour les situations qui les prévoient', () => {
    expect(situationNeedsPartner('marie')).toBe(true);
    expect(situationNeedsPartner('celibataire')).toBe(false);
    expect(situationAllowsLink('complique')).toBe(true);
    expect(situationAllowsLink('marie')).toBe(false);
  });

  it('détecte et normalise les détails renseignés', () => {
    expect(hasSituationDetails({ partnerName: 'Aïcha' })).toBe(true);
    expect(hasSituationDetails({ partnerName: '  ' })).toBe(false);
    expect(situationDetailsOf({ situationDetails: null })).toEqual({});
    expect(situationDetailsOf(null)).toEqual({});
  });
});
