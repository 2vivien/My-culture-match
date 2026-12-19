import React from 'react';

export const WeeklyTrioHeader: React.FC = () => (
  <div data-testid="love-weekly-trio" className="mb-4 rounded-[10px] border border-app-border bg-app-card p-4">
    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#e77259]">Trio hebdomadaire</p>
    <p className="mt-1.5 text-sm leading-6 text-app-text">
      Voici les trois personnes que je te propose cette semaine. Tu peux en aimer une, deux ou trois - le bouton info de chaque carte explique pourquoi je la propose.
    </p>
  </div>
);
