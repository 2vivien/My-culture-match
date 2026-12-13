import React, { useState } from 'react';
import { Heart, AlertTriangle } from 'lucide-react';
import { useLoveAdminMetrics } from '@/src/hooks/useAdmin';
import { cn } from '@/src/lib/utils';

const PERIODS = [7, 30, 90] as const;
const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 1000) / 10} %`);
const AI_OUTCOMES: Record<string, string> = { timeout: 'Délai dépassé', unavailable: 'Indisponible', invalid_output: 'Sortie invalide', refusal: 'Refus' };

const Stat: React.FC<{ label: string; value: string | number; hint?: string }> = ({ label, value, hint }) => {
  return (
    <div className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
      <p className="text-xs font-medium text-app-gray dark:text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-app-black dark:text-white">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-app-gray dark:text-zinc-500">{hint}</p>}
    </div>
  );
};

/** #350-c — Pilotage du matching Love : agrégats sans identifiant, lus dans les vues SQL et les compteurs. */
export const AdminLovePage: React.FC = () => {
  const [days, setDays] = useState<number>(30);
  const { data, isLoading, isError } = useLoveAdminMetrics(days);

  if (isLoading) {
    return <div className="p-12 text-center"><div className="w-8 h-8 border-2 border-app-border dark:border-zinc-700 border-t-app-black dark:border-t-white rounded-full animate-spin mx-auto" /></div>;
  }
  if (isError || !data) return <p className="p-6 text-sm text-red-500">Impossible de charger les métriques Love.</p>;

  const { matching: m, funnel: f, errors } = data;
  const aiErrors = Object.entries(errors.ai);

  return (
    <div className="space-y-6" data-testid="admin-love-metrics">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-app-black dark:text-white"><Heart className="h-5 w-5 text-[#e77259]" />Matching Love</h2>
        <div className="flex gap-1 rounded-full border border-app-border dark:border-zinc-800 p-1">
          {PERIODS.map((p) => (
            <button key={p} onClick={() => setDays(p)} className={cn('rounded-full px-3 py-1 text-xs font-semibold', days === p ? 'bg-app-black text-white dark:bg-white dark:text-black' : 'text-app-gray hover:bg-app-muted')}>{p} j</button>
          ))}
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Recherches exécutées" value={m.searches.executed} hint={`${m.searches.failed} en échec`} />
        <Stat label="Recherches vides" value={pct(m.searches.emptyRate)} hint={`${m.searches.empty} sans résultat`} />
        <Stat label="Taux de rendu" value={pct(m.renderRate)} hint={`${m.rendered} affichés / ${m.returned} renvoyés`} />
        <Stat label="Taux de vue" value={pct(m.viewRate)} hint={`${m.seen} vus (50 % pendant 1 s)`} />
        <Stat label="Demandes envoyées" value={m.requestsSent} />
        <Stat label="Passés" value={m.passed} />
        <Stat label="Plus tard" value={m.deferred} />
        <Stat label="Matchs (total)" value={f.matches} hint={`Acceptation des demandes : ${pct(f.acceptanceRate)}`} />
      </section>

      <section className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <h3 className="mb-3 text-sm font-semibold text-app-black dark:text-white">Par rang dans la sélection</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="admin-love-by-rank">
            <thead><tr className="text-left text-xs text-app-gray dark:text-zinc-400">
              {['Rang', 'Renvoyés', 'Affichés', 'Vus', 'Fiches', 'Acceptés', 'Acceptation / vus', 'Matchs'].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {m.byRank.length === 0 && <tr><td colSpan={8} className="px-2 py-3 text-app-gray">Aucune sélection sur la période.</td></tr>}
              {m.byRank.map((r) => (
                <tr key={r.rank} className="border-t border-app-border dark:border-zinc-800 text-app-black dark:text-white">
                  <td className="px-2 py-1.5 font-semibold">{r.rank}</td><td className="px-2 py-1.5">{r.returned}</td><td className="px-2 py-1.5">{r.rendered}</td>
                  <td className="px-2 py-1.5">{r.seen}</td><td className="px-2 py-1.5">{r.profileOpened}</td><td className="px-2 py-1.5">{r.accepted}</td>
                  <td className="px-2 py-1.5">{pct(r.acceptanceRate)}</td><td className="px-2 py-1.5">{r.matched}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-app-gray dark:text-zinc-500">Une carte non affichée ou non vue n’est pas un refus : ne pas comparer les rangs sur les seuls profils renvoyés.</p>
      </section>

      <section className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-app-black dark:text-white"><AlertTriangle className="h-4 w-4 text-amber-500" />Erreurs de cette instance du serveur depuis son démarrage, le {new Date(errors.since).toLocaleString('fr-FR')}</h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Moteur Love" value={errors.engine} />
          {aiErrors.length === 0 ? <Stat label="LLM" value={0} /> : aiErrors.map(([k, v]) => <Stat key={k} label={`LLM : ${AI_OUTCOMES[k] ?? k}`} value={v} />)}
        </div>
        <p className="mt-2 text-[11px] text-app-gray dark:text-zinc-500">Compteurs de cette instance ; l’historique complet est dans Prometheus.</p>
      </section>
    </div>
  );
};
