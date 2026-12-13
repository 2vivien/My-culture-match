# Flag Wars (frontend + mocks)

Bataille mondiale de drapeaux : carte TopoJSON du monde, poses +1 / Flash +3 /
Grand +10, stock horaire, série de 4, coffre quotidien, coupes hebdomadaires,
boutique FCFA simulée, carte de partage. Aucun backend : toute la logique vit
dans `src/services/flagWar/` (moteur mock en mémoire, aucun bot — les scores
des autres pays sont figés sauf expiration Flash, spec §20.5). Tant qu'aucun
état serveur n'existe, l'interface l'étiquette explicitement « Prototype ·
simulation » (sidebar, en-tête, bannière en jeu, carte de partage) et l'état
est perdu au rechargement de la page.

- Page : `src/pages/FlagWarPage.tsx` (assemblage uniquement)
- État/temps réel mock : `src/hooks/useFlagWar*.ts`
- Règles pures testables : `src/services/flagWar/engine.ts`
- Carte : `d3-geo` + `topojson-client`, données world-atlas 110m chargées au
  lancement ; en échec réseau, état hors-ligne propre avec accès aux pays.
