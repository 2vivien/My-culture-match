/** #348 — Équivalence : la sortie de l'analyse déterministe sur 40 phrases de référence est figée. */
import { describe, expect, it } from 'vitest';
import { deterministicParse } from '../../../src/modules/love/love.criteria';

const PHRASES = [
  'une femme entre 25 et 35 ans', 'un homme sérieux', 'je cherche une relation sérieuse', 'quelqu’un de proche de ma région',
  'une femme qui aime voyager', 'un homme entre 30 et 40 ans pour le mariage', 'sans engagement', 'une relation légère',
  'quelqu’un qui aime la musique et la cuisine', 'une personne spirituelle', 'un homme qui aime le sport', 'une femme de 28 à 32 ans',
  'entre 40 et 30 ans', 'entre 12 et 15 ans', 'quelqu’un de mon village, voisin', 'une femme ouverte, culture et lecture',
  'on se parle tous les jours', 'quelques fois par semaine', 'de façon spontanée', 'en continu, tout le temps',
  'je règle les conflits immédiatement', 'je prends du recul', 'je préfère réfléchir avant', 'par écrit d’abord',
  'une femme sérieuse entre 25 et 30 ans, proche', 'un homme, long terme, famille', 'aventure et voyage', 'quelqu’un',
  'salut', 'je ne sais pas encore', 'une femme de 18 à 99 ans', 'des femmes', 'des hommes', 'engagement',
  'quelqu’un qui aime la famille et la cuisine', 'un homme qui parle chaque jour', 'une femme, réfléchie',
  'ma région, une femme, musique', 'entre 25 - 35', 'vas y donne moi juste la personne',
];

describe('deterministicParse : 40 phrases de référence', () => {
  it('a 40 phrases', () => { expect(PHRASES).toHaveLength(40); });
  it('sortie figée', () => {
    expect(Object.fromEntries(PHRASES.map((p) => [p, deterministicParse(p)]))).toMatchSnapshot();
  });
});
