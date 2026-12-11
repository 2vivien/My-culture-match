import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { loveService, type LoveProfileAnswers, type LoveProfileResponse } from '@/src/services/loveService';

/**
 * Questionnaire de première utilisation de Love, présenté comme une discussion avec l'IA :
 * 6 questions maximum, une seule fois, modifiables ensuite.
 */

type AnswersMap = Partial<Record<keyof LoveProfileAnswers, unknown>>;

type Step =
  | { key: keyof LoveProfileAnswers; kind: 'single'; question: string; options: Record<string, string>; optional?: boolean }
  | { key: keyof LoveProfileAnswers; kind: 'multi'; question: string; min: number; max: number; options: Record<string, string>; optional?: boolean; source?: keyof LoveProfileAnswers; exclude?: keyof LoveProfileAnswers }
  | { key: 'understood'; kind: 'text'; question: string }
  | { key: 'astrology'; kind: 'astro'; question: string };

const VALUE_OPTIONS: Record<string, string> = { respect: 'Respect', honesty: 'Honnêteté', fidelity: 'Fidélité', freedom: 'Liberté', family: 'Famille', ambition: 'Ambition', curiosity: 'Curiosité', spirituality: 'Spiritualité', humor: 'Humour', stability: 'Stabilité', adventure: 'Aventure', empathy: 'Empathie', communication: 'Communication', independence: 'Indépendance', creativity: 'Créativité' };
const LIFESTYLE_OPTIONS: Record<string, string> = { travel: 'Voyage', music: 'Musique', sport: 'Sport', cooking: 'Cuisine', reading: 'Lecture', art: 'Art', entrepreneurship: 'Entrepreneuriat', technology: 'Technologie', nature: 'Nature', 'going-out': 'Sorties', games: 'Jeux', cinema: 'Cinéma', learning: 'Apprentissage', family: 'Famille', culture: 'Culture', languages: 'Langues' };

const STEPS: Step[] = [
  { key: 'goals', kind: 'multi', min: 1, max: 4, question: 'Qu’est-ce que tu recherches en ce moment ?', options: { serious: 'Une relation sérieuse', progressive: 'Apprendre à se connaître', open: 'Une relation ouverte, à définir', intercultural: 'Une rencontre interculturelle avant tout' } },
  { key: 'relationship', kind: 'single', question: 'Quel type de relation aimerais-tu construire ?', options: { serious: 'Sérieux / long terme', casual: 'Sans engagement', slow: 'Je veux prendre mon temps', unsure: 'Je ne sais pas encore' } },
  { key: 'values', kind: 'multi', min: 3, max: 5, question: 'Quelles sont tes valeurs les plus importantes ? (3 à 5)', options: VALUE_OPTIONS },
  { key: 'valuesHard', kind: 'multi', min: 0, max: 5, optional: true, source: 'values', question: 'Parmi elles, lesquelles sont indispensables pour toi ? (optionnel, tu peux passer)', options: VALUE_OPTIONS },
  { key: 'lifestyle', kind: 'multi', min: 5, max: 8, question: 'Quel style de vie te ressemble ? (5 à 8)', options: LIFESTYLE_OPTIONS },
  { key: 'lifestyleShared', kind: 'multi', min: 0, max: 8, optional: true, source: 'lifestyle', question: 'Lesquels aimerais-tu partager avec ton/ta partenaire ? (optionnel, tu peux passer)', options: LIFESTYLE_OPTIONS },
  { key: 'lifestylePersonal', kind: 'multi', min: 0, max: 8, optional: true, source: 'lifestyle', exclude: 'lifestyleShared', question: 'Lesquels préfères-tu garder pour toi ? (optionnel, tu peux passer)', options: LIFESTYLE_OPTIONS },
  { key: 'communication', kind: 'single', optional: true, question: 'Comment préfères-tu communiquer au quotidien ? (optionnel, tu peux passer)', options: { frequent: 'Régulièrement dans la journée', daily: 'Chaque jour', weekly: 'Quelques fois par semaine', spontaneous: 'De façon spontanée', none: 'Sans préférence' } },
  { key: 'conflictStyle', kind: 'single', optional: true, question: 'Quand il y a un désaccord, tu préfères… ? (optionnel, des styles différents ne sont pas incompatibles)', options: { immediate: 'En discuter immédiatement, calmement', distance: 'Prendre du recul d’abord', reflect: 'Réfléchir avant de répondre', written: 'Écrire d’abord', depends: 'Ça dépend' } },
  { key: 'distance', kind: 'single', question: 'Quelle distance est confortable pour toi ?', options: { city: 'Même ville', km25: '25 km', km50: '50 km', km100: '100 km', country: 'Même pays', international: 'International' } },
  { key: 'astrology', kind: 'astro', question: 'Astrologie (optionnel) : si tu le souhaites, je peux calculer ton thème natal pour une affinité affichée séparément — jamais un filtre, jamais une décision. Tu peux passer.' },
  { key: 'understood', kind: 'text', question: 'Dernière question, libre : qu’est-ce qui te fait te sentir réellement compris(e) par quelqu’un ?' },
];

/** Options effectives : pour les étapes liées (subset), restreintes aux réponses sources. */
function stepOptions(step: Step, answers: AnswersMap): Record<string, string> {
  if (step.kind !== 'multi' || !step.source) return step.kind === 'text' || step.kind === 'astro' ? {} : step.options;
  const selected = (answers[step.source] as string[] | undefined) ?? [];
  const excluded = step.exclude ? ((answers[step.exclude] as string[] | undefined) ?? []) : [];
  return Object.fromEntries(selected.filter((v) => !excluded.includes(v)).map((v) => [v, step.options[v] ?? v]));
}

interface Props {
  onDone: (saved?: LoveProfileResponse) => void;
  /** Réponses déjà enregistrées : active le mode « modification », questionnaire pré-rempli. */
  initialAnswers?: LoveProfileAnswers | null;
  /** Mode modification : permet de quitter sans rien changer. */
  onCancel?: () => void;
  /** Aperçu de la discussion sans terminer le questionnaire. */
  onPreview?: () => void;
  /** Affiché dans la discussion Love au lieu d'une page séparée. */
  embedded?: boolean;
}

/** Sélection / texte pré-remplis d'une étape à partir des réponses déjà enregistrées. */
function prefill(step: Step, initial?: LoveProfileAnswers | null): { selection: string[]; text: string } {
  const value = initial?.[step.key];
  if (step.kind === 'text') return { selection: [], text: typeof value === 'string' ? value : '' };
  return { selection: Array.isArray(value) ? value : typeof value === 'string' ? [value] : [], text: '' };
}

export const LoveOnboarding: React.FC<Props> = ({ onDone, initialAnswers, onCancel, embedded = false }) => {
  const editing = Boolean(initialAnswers);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<keyof LoveProfileAnswers, unknown>>>({});
  const [selection, setSelection] = useState<string[]>(() => prefill(STEPS[0]!, initialAnswers).selection);
  const [text, setText] = useState(() => prefill(STEPS[0]!, initialAnswers).text);
  const [astroOn, setAstroOn] = useState(() => Boolean(initialAnswers?.astrology?.enabled));
  const [birthTime, setBirthTime] = useState(() => initialAnswers?.astrology?.birthTime ?? '');
  const [birthLat, setBirthLat] = useState(() => initialAnswers?.astrology?.birthLatitude !== undefined ? String(initialAnswers.astrology.birthLatitude) : '');
  const [birthLon, setBirthLon] = useState(() => initialAnswers?.astrology?.birthLongitude !== undefined ? String(initialAnswers.astrology.birthLongitude) : '');
  const [birthPlace, setBirthPlace] = useState(() => initialAnswers?.astrology?.birthPlaceLabel ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const step = STEPS[index]!;

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [index, selection]);

  const history = useMemo(() => STEPS.slice(0, index).map((s) => {
    const value = answers[s.key];
    const label = s.kind === 'text'
      ? (typeof value === 'string' && value ? value : 'Je préfère passer')
      : s.kind === 'astro'
        ? (value ? 'Affinité astrologique activée' : 'Je préfère passer')
        : (Array.isArray(value) ? value : [value]).filter(Boolean).map((v) => stepOptions(s, answers)[String(v)] ?? String(v)).join(', ') || 'Je préfère passer';
    return { question: s.question, label };
  }), [answers, index]);

  const finish = async (final: Partial<Record<keyof LoveProfileAnswers, unknown>>) => {
    setSaving(true); setError(null);
    try { const saved = await loveService.saveProfile(final as LoveProfileAnswers); onDone(saved); }
    catch (e) { setError(e instanceof Error ? e.message : 'Impossible d’enregistrer tes réponses.'); setSaving(false); }
  };

  const advance = (value: unknown) => {
    const next = { ...answers, [step.key]: value };
    const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
    if ((step.kind === 'text' || (step.kind !== 'astro' && 'optional' in step && step.optional) || step.kind === 'astro') && empty) delete next[step.key];
    // Cohérence des sous-ensembles : si la source change, on retire ce qui n'en fait plus partie.
    if (step.key === 'values' && Array.isArray(value) && Array.isArray(next.valuesHard)) next.valuesHard = next.valuesHard.filter((v) => value.includes(v as string));
    if (step.key === 'values' && Array.isArray(value) && Array.isArray(next.valuesSoft)) next.valuesSoft = next.valuesSoft.filter((v) => value.includes(v as string));
    if (step.key === 'lifestyle' && Array.isArray(value)) {
      if (Array.isArray(next.lifestyleShared)) next.lifestyleShared = next.lifestyleShared.filter((v) => value.includes(v as string));
      if (Array.isArray(next.lifestylePersonal)) next.lifestylePersonal = next.lifestylePersonal.filter((v) => value.includes(v as string));
    }
    setAnswers(next);
    if (index === STEPS.length - 1) { void finish(next); return; }
    const following = prefill(STEPS[index + 1]!, initialAnswers);
    setSelection(following.selection); setText(following.text); setIndex(index + 1);
  };

  const toggle = (option: string) => {
    if (step.kind !== 'multi') return;
    setSelection((cur) => cur.includes(option) ? cur.filter((o) => o !== option) : cur.length < step.max ? [...cur, option] : cur);
  };

  return (
    <div className={embedded ? 'mx-auto w-full max-w-3xl' : 'mx-auto flex h-full w-full max-w-3xl flex-col px-4 py-6'}>
      <header className={embedded ? 'mb-4' : 'mb-4 flex items-center gap-3'}>
        <div>
          <h1 className="text-lg font-semibold text-app-text">{editing ? 'Modifier mes préférences Love' : 'Faisons connaissance'} ({index + 1}/{STEPS.length})</h1>
        </div>
        {editing && onCancel && <button type="button" disabled={saving} onClick={onCancel} className="ml-auto rounded-full border border-app-border px-4 py-1.5 text-xs font-semibold text-app-gray disabled:opacity-40">Annuler</button>}
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto pb-4">
        <Bubble role="assistant">{editing ? 'Voici tes réponses actuelles : garde-les ou change-les, rien n’est enregistré avant la dernière question.' : 'Avant ta première recherche, j’ai quelques questions pour mieux te comprendre. Tu pourras tout modifier ensuite.'}</Bubble>
        {history.map((h) => (
          <React.Fragment key={h.question}>
            <Bubble role="assistant">{h.question}</Bubble>
            <Bubble role="user">{h.label}</Bubble>
          </React.Fragment>
        ))}
        <Bubble role="assistant">{step.question}</Bubble>
        {step.kind !== 'text' && step.kind !== 'astro' && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(stepOptions(step, answers)).map(([value, label]) => {
              const active = selection.includes(value);
              return (
                <button key={value} type="button" disabled={saving}
                  onClick={() => (step.kind === 'single' ? advance(value) : toggle(value))}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${active ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900' : 'border-app-border text-app-text hover:border-zinc-500'}`}>
                  {label}
                </button>
              );
            })}
          </div>
        )}
        {step.kind === 'multi' && (
          <div className="flex gap-2">
            <button type="button" disabled={saving || selection.length < step.min}
              onClick={() => advance(selection)}
              className="rounded-full bg-zinc-900 px-5 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">
              Valider{selection.length > 0 ? ` (${selection.length}/${step.max})` : ''}
            </button>
            {step.optional && <button type="button" disabled={saving} onClick={() => advance(undefined)} className="rounded-full border border-app-border px-5 py-2 text-xs font-semibold text-app-gray">Passer</button>}
          </div>
        )}
        {step.kind === 'single' && step.optional && (
          <button type="button" disabled={saving} onClick={() => advance(undefined)} className="rounded-full border border-app-border px-5 py-2 text-xs font-semibold text-app-gray">Passer</button>
        )}
        {step.kind === 'astro' && (
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-app-text"><input type="checkbox" checked={astroOn} onChange={(e) => setAstroOn(e.target.checked)} /> Activer l’affinité astrologique (optionnel, jamais un filtre)</label>
            {astroOn && (
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Heure de naissance (HH:MM)" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} placeholder="Heure de naissance (HH:MM)" className="rounded-xl border border-app-border bg-app-bg p-2 text-sm text-app-text outline-none" />
                <input aria-label="Lieu de naissance" value={birthPlace} onChange={(e) => setBirthPlace(e.target.value)} placeholder="Lieu de naissance (libellé)" className="rounded-xl border border-app-border bg-app-bg p-2 text-sm text-app-text outline-none" />
                <input aria-label="Latitude du lieu de naissance" inputMode="decimal" value={birthLat} onChange={(e) => setBirthLat(e.target.value)} placeholder="Latitude (-90 à 90)" className="rounded-xl border border-app-border bg-app-bg p-2 text-sm text-app-text outline-none" />
                <input aria-label="Longitude du lieu de naissance" inputMode="decimal" value={birthLon} onChange={(e) => setBirthLon(e.target.value)} placeholder="Longitude (-180 à 180)" className="rounded-xl border border-app-border bg-app-bg p-2 text-sm text-app-text outline-none" />
              </div>
            )}
            <div className="flex gap-2">
              <button type="button" disabled={saving || (astroOn && birthTime !== '' && !/^\d{2}:\d{2}$/.test(birthTime))}
                onClick={() => advance(astroOn ? { enabled: true, ...(birthTime ? { birthTime } : {}), ...(birthLat !== '' && birthLon !== '' ? { birthLatitude: Number(birthLat), birthLongitude: Number(birthLon) } : {}), ...(birthPlace.trim() ? { birthPlaceLabel: birthPlace.trim() } : {}) } : undefined)}
                className="rounded-full bg-zinc-900 px-5 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">
                Valider
              </button>
              <button type="button" disabled={saving} onClick={() => advance(undefined)} className="rounded-full border border-app-border px-5 py-2 text-xs font-semibold text-app-gray">Passer</button>
            </div>
          </div>
        )}
        {step.kind === 'text' && (
          <div className="space-y-2">
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} placeholder="Ta réponse (facultative)…"
              className="w-full resize-none rounded-2xl border border-app-border bg-app-bg p-3 text-sm text-app-text outline-none" />
            <div className="flex gap-2">
              <button type="button" disabled={saving} onClick={() => advance(text.trim())} className="rounded-full bg-zinc-900 px-5 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">{saving ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Terminer'}</button>
              <button type="button" disabled={saving} onClick={() => advance('')} className="rounded-full border border-app-border px-5 py-2 text-xs font-semibold text-app-gray">Passer</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
        <div ref={endRef} />
      </div>
    </div>
  );
};

const Bubble: React.FC<{ role: 'assistant' | 'user'; children: React.ReactNode }> = ({ role, children }) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
    <div className={`max-w-[88%] rounded-[24px] px-4 py-3 text-sm leading-6 ${role === 'user' ? 'rounded-br-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'rounded-bl-md bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100'}`}>{children}</div>
  </motion.div>
);
