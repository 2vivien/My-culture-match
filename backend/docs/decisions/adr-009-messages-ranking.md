# ADR-009 — Classement de la surface Messages

## Statut
Accepté. Flag `FEATURE_MESSAGE_RANKING` (`false` par défaut) ; rollback immédiat vers l'ordre chronologique actuel.

## Décision
Score déterministe borné [0,1], calculé uniquement depuis des champs déjà présents dans `ConversationSummary` :
`S = .40·logcap(unreadCount,10) + .35·exp(−heuresDepuisDernierMessage/72) + .15·(groupe ? .5 : enLigne ? 1 : .6) + .10·1` (sécurité : les conversations inaccessibles sont exclues en amont par `canAccessConversation`).

Départage : `S↓`, `lastMessageAt↓`, `id↑`. Pagination par tranche bornée, sans doublon. Aucun bandit ni LLM : pas de `product_events` fiable pour la surface Messages. Aucune raison affichée fabriquée : l'ordre seul est renvoyé.

## Exclusions
Blocage dans un sens ou l'autre, participant retiré, conversation supprimée : filtrage avant score, inchangé.
