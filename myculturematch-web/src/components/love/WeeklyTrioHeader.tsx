import React from 'react';
import { Heart, X } from 'lucide-react';

export const WeeklyTrioHeader: React.FC = () => (
  <div data-testid="love-weekly-trio" className="mb-4 rounded-[10px] border border-app-border bg-app-card p-4">
    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#e77259]">Trio hebdomadaire</p>
    <p className="mt-1.5 text-sm leading-6 text-app-text">
      Voici les trois personnes que je te propose cette semaine. Glisse une carte vers la droite pour l’aimer, vers la gauche pour passer - ou utilise les boutons de la carte.
    </p>
    <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
        <Heart className="h-3 w-3 fill-current" />Glisser à droite : j’aime
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-app-border bg-app-muted px-2.5 py-1 text-app-gray">
        <X className="h-3 w-3" />Glisser à gauche : passer
      </span>
    </div>
  </div>
);
