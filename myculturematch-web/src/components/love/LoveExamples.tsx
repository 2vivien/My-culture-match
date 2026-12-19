import React from 'react';

const SAMPLE_TRIO = [
  { initial: 'A', name: 'Awa, 28 ans', detail: 'Origine partagée - 92 %' },
  { initial: 'K', name: 'Kwame, 31 ans', detail: 'Valeurs proches - 88 %' },
  { initial: 'M', name: 'Mariam, 26 ans', detail: 'Langue commune - 85 %' },
];

/** Aperçu statique de l’échange réel, affiché tant qu’aucun message n’a été envoyé. */
export const LoveExamples: React.FC = () => (
  <div data-testid="love-examples" className="space-y-3 pl-2 pt-1">
    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-app-gray">Exemple de conversation</p>
    <div className="flex justify-end">
      <div className="max-w-[88%] rounded-[24px] rounded-br-md bg-[#e77259] px-4 py-3 text-sm leading-6 text-white">
        <p>Une femme de 25 à 35 ans, sérieuse, qui aime voyager</p>
      </div>
    </div>
    <div className="flex justify-start">
      <div className="max-w-[88%] rounded-[24px] rounded-bl-md bg-app-muted px-4 py-3 text-sm leading-6 text-app-text">
        <p>C’est noté : une femme de 25 à 35 ans, en relation sérieuse, qui aime voyager. Je te propose trois personnes cette semaine ?</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-current/10 bg-white/60 px-2.5 py-1 text-[11px] font-semibold text-app-text dark:bg-black/10">25 - 35 ans</span>
          <span className="rounded-full border border-current/10 bg-white/60 px-2.5 py-1 text-[11px] font-semibold text-app-text dark:bg-black/10">Relation sérieuse</span>
          <span className="rounded-full border border-current/10 bg-white/60 px-2.5 py-1 text-[11px] font-semibold text-app-text dark:bg-black/10">voyager</span>
        </div>
        <span aria-hidden="true" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#e77259] px-4 py-2 text-xs font-semibold text-white">Lancer la recherche</span>
      </div>
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {SAMPLE_TRIO.map((person) => (
        <div key={person.name} className="flex items-center gap-3 rounded-[10px] border border-app-border bg-app-card p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-muted text-base font-semibold text-app-text">{person.initial}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-app-text">{person.name}</span>
            <span className="block truncate text-xs text-app-gray">{person.detail}</span>
          </span>
        </div>
      ))}
    </div>
    <p className="text-xs leading-5 text-app-gray">
      Après la recherche, tes vraies cartes apparaissent ainsi : glisse vers la droite pour aimer, vers la gauche pour passer - ou utilise les boutons de la carte.
    </p>
  </div>
);
