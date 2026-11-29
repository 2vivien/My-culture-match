import React from 'react';
import type { CultureCard as Card } from '../../services/cultureCardsService';

export const CultureCard: React.FC<{ card: Card }> = ({ card }) => (
  <article className="rounded-2xl border border-app-border bg-white dark:bg-zinc-900 p-4 shadow-sm">
    <span className="text-xs uppercase tracking-wide text-app-muted">{card.category}</span>
    <h3 className="mt-1 text-base font-semibold">{card.title}</h3>
    <p className="mt-2 text-sm text-app-muted">{card.content}</p>
    {card.source && <p className="mt-2 text-xs text-app-muted/70">Source : {card.source}</p>}
  </article>
);
