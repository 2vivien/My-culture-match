import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { loveService, type LoveProfileAnswers, type LoveProfileResponse, type LoveProfileSuggestions } from '@/src/services/loveService';

/**
 * Questionnaire Love (complément relationnel, pas un second onboarding) : les 9 questions
 * au choix se répondent toutes — pas de « passer ». Seule la dernière, en texte libre, peut
 * rester vide. Aucune question astro : le thème est calculé dans le moteur depuis la date
 * de naissance déjà connue du profil.
 */

type AnswersMap = Partial<Record<keyof LoveProfileAnswers, unknown>>;

type Step =
  | { key: keyof LoveProfileAnswers; kind: 'single'; question: string; options: Record<string, string> }
  | { key: keyof LoveProfileAnswers; kind: 'multi'; question: string; min: number; max: number; options: Record<string, string>; source?: keyof LoveProfileAnswers; exclude?: keyof LoveProfileAnswers }
  | { key: 'understood'; kind: 'text'; question: string };

const VALUE_OPTIONS: Record<string, string> = { respect: 'Respect', honesty: 'Honnêteté', fidelity: 'Fidélité', freedom: 'Liberté', family: 'Famille', ambition: 'Ambition', curiosity: 'Curiosité', spirituality: 'Spiritualité', humor: 'Humour', stability: 'Stabilité', adventure: 'Aventure', empathy: 'Empathie', communication: 'Communication', independence: 'Indépendance', creativity: 'Créativité' };
const LIFESTYLE_OPTIONS: Record<string, string> = { travel: 'Voyage', music: 'Musique', sport: 'Sport', cooking: 'Cuisine', reading: 'Lecture', art: 'Art', entrepreneurship: 'Entrepreneuriat', technology: 'Technologie', nature: 'Nature', 'going-out': 'Sorties', games: 'Jeux', cinema: 'Cinéma', learning: 'Apprentissage', family: 'Famille', culture: 'Culture', languages: 'Langues' };

const STEPS: Step[] = [
  { key: 'goals', kind: 'multi', min: 1, max: 4, question: 'Qu’est-ce que tu recherches en ce moment ?', options: { serious: 'Une relation sérieuse', progressive: 'Apprendre à se connaître', open: 'Une relation ouverte, à définir', intercultural: 'Une rencontre interculturelle avant tout' } },
  { key: 'relationship', kind: 'single', question: 'Quel type de relation aimerais-tu construire ?', options: { serious: 'Sérieux / long terme', casual: 'Sans engagement', slow: 'Je veux prendre mon temps', unsure: 'Je ne sais pas encore' } },
  { key: 'values', kind: 'multi', min: 3, max: 5, question: 'Quelles sont tes valeurs les plus importantes ? (3 à 5)', options: VALUE_OPTIONS },
  { key: 'valuesHard', kind: 'multi', min: 1, max: 5, source: 'values', question: 'Parmi elles, lesquelles sont indispensables pour toi ?', options: VALUE_OPTIONS },
  { key: 'lifestyle', kind: 'multi', min: 5, max: 8, question: 'Quel style de vie te ressemble ? (5 à 8)', options: LIFESTYLE_OPTIONS },
  { key: 'lifestyleShared', kind: 'multi', min: 1, max: 8, source: 'lifestyle', question: 'Lesquels aimerais-tu partager avec ton/ta partenaire ?', options: LIFESTYLE_OPTIONS },
  { key: 'lifestylePersonal', kind: 'multi', min: 1, max: 8, source: 'lifestyle', exclude: 'lifestyleShared', question: 'Lesquels préfères-tu garder pour toi ?', options: LIFESTYLE_OPTIONS },
  { key: 'communication', kind: 'single', question: 'Comment préfères-tu communiquer au quotidien ?', options: { frequent: 'Régulièrement dans la journée', daily: 'Chaque jour', weekly: 'Quelques fois par semaine', spontaneous: 'De façon spontanée', none: 'Sans préférence' } },
  { key: 'conflictStyle', kind: 'single', question: 'Quand il y a un désaccord, tu préfères… ? (des styles différents ne sont pas incompatibles)', options: { immediate: 'En discuter immédiatement, calmement', distance: 'Prendre du recul d’abord', reflect: 'Réfléchir avant de répondre', written: 'Écrire d’abord', depends: 'Ça dépend' } },
  { key: 'distance', kind: 'single', question: 'Quelle distance est confortable pour toi ?', options: { city: 'Même ville', km25: '25 km', km50: '50 km', km100: '100 km', country: 'Même pays', international: 'International' } },
  { key: 'understood', kind: 'text', question: 'Dernière question, libre : qu’est-ce qui te fait te sentir réellement compris(e) par quelqu’un ?' },
];

/** Options effectives : pour les étapes liées (subset), restreintes aux réponses sources. */
function stepOptions(step: Step, answers: AnswersMap): Record<string, string> {
  if (step.kind !== 'multi' || !step.source) return step.kind === 'text' ? {} : step.options;
  const selected = (answers[step.source] as string[] | undefined) ?? [];
  const excluded = step.exclude ? ((answers[step.exclude] as string[] | undefined) ?? []) : [];
  return Object.fromEntries(selected.filter((v) => !excluded.includes(v)).map((v) => [v, step.options[v] ?? v]));
}

interface Props {
  onDone: (saved?: LoveProfileResponse) => void;
  /** Réponses déjà enregistrées : active le mode « modification », questionnaire pré-rempli. */
  initialAnswers?: LoveProfileAnswers | null;
  /** Suggestions issues du profil général : pré-remplissent, sans jamais enregistrer seules. */
  suggestions?: LoveProfileSuggestions | null;
  /** Mode modification : permet de quitter sans rien changer. */
  onCancel?: () => void;
  /** Aperçu de la discussion sans terminer le questionnaire. */
  onPreview?: () => void;
  /** Affiché dans la discussion Love au lieu d'une page séparée. */
  embedded?: boolean;
}

/** Sélection / texte pré-remplis : réponse enregistrée d'abord, suggestion du profil général ensuite. */
function prefill(step: Step, initial?: LoveProfileAnswers | null, suggestions?: LoveProfileSuggestions | null): { selection: string[]; text: string } {
  const savedValue = initial?.[step.key];
  const suggestedValue = (suggestions as Partial<Record<keyof LoveProfileAnswers, unknown>> | null | undefined)?.[step.key];
  const value = savedValue !== undefined ? savedValue : suggestedValue;
  if (step.kind === 'text') return { selection: [], text: typeof value === 'string' ? value : '' };
  return { selection: Array.isArray(value) ? value : typeof value === 'string' ? [value] : [], text: '' };
}

export const LoveOnboarding: React.FC<Props> = ({ onDone, initialAnswers, suggestions, onCancel, embedded = false }) => {
  const editing = Boolean(initialAnswers);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<keyof LoveProfileAnswers, unknown>>>({});
  const [selection, setSelection] = useState<string[]>(() => prefill(STEPS[0]!, initialAnswers, suggestions).selection);
  const [text, setText] = useState(() => prefill(STEPS[0]!, initialAnswers, suggestions).text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const step = STEPS[index]!;

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [index, selection]);

  const history = useMemo(() => STEPS.slice(0, index).map((s) => {
    const value = answers[s.key];
    const label = s.kind === 'text'
      ? (typeof value === 'string' && value ? value : 'Sans réponse')
      : (Array.isArray(value) ? value : [value]).filter(Boolean).map((v) => stepOptions(s, answers)[String(v)] ?? String(v)).join(', ') || 'Sans réponse';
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
    if (empty) delete next[step.key];
    // Cohérence des sous-ensembles : si la source change, on retire ce qui n'en fait plus partie.
    if (step.key === 'values' && Array.isArray(value) && Array.isArray(next.valuesHard)) next.valuesHard = next.valuesHard.filter((v) => value.includes(v as string));
    if (step.key === 'values' && Array.isArray(value) && Array.isArray(next.valuesSoft)) next.valuesSoft = next.valuesSoft.filter((v) => value.includes(v as string));
    if (step.key === 'lifestyle' && Array.isArray(value)) {
      if (Array.isArray(next.lifestyleShared)) next.lifestyleShared = next.lifestyleShared.filter((v) => value.includes(v as string));
      if (Array.isArray(next.lifestylePersonal)) next.lifestylePersonal = next.lifestylePersonal.filter((v) => value.includes(v as string));
    }
    setAnswers(next);
    if (index === STEPS.length - 1) { void finish(next); return; }
    const following = prefill(STEPS[index + 1]!, initialAnswers, suggestions);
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
        {step.kind !== 'text' && (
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
          <button type="button" disabled={saving || selection.length < step.min}
            onClick={() => advance(selection)}
            className="rounded-full bg-zinc-900 px-5 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">
            Valider{selection.length > 0 ? ` (${selection.length}/${step.max})` : ''}
          </button>
        )}
        {step.kind === 'text' && (
          <div className="space-y-2">
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} placeholder="Ta réponse (facultative)…"
              className="w-full resize-none rounded-2xl border border-app-border bg-app-bg p-3 text-sm text-app-text outline-none" />
            <button type="button" disabled={saving} onClick={() => advance(text.trim())} className="rounded-full bg-zinc-900 px-5 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">{saving ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Terminer'}</button>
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
