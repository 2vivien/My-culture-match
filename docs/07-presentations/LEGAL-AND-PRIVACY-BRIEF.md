# Brief juridique et confidentialité

## Documents publics en place

| Document | URL | Nature | État |
|---|---|---|---|
| Conditions générales d'utilisation | `/conditions` | Contrat plateforme ↔ utilisateur | Brouillon avancé (P4), marqueurs juridiques actifs |
| Politique de confidentialité | `/confidentialite` | Information sur les traitements | Brouillon avancé (P4), marqueurs actifs |
| Règles de la communauté | `/regles` | Conduite, signalement, sanctions, recours | Brouillon (P2), marqueurs actifs |

## Ce que le code démontre déjà (à ne pas confondre avec une validation juridique)

- Consentements granulaires appliqués côté serveur ; blocage prioritaire ; séparation Follow/Love ; Love réservé aux 18+ avec contrôle serveur ; accès général 16+ contrôlé à l'inscription (front + back).
- Export personnel JSON (catégories listées, plafond 10 000/liste, messages envoyés uniquement, secrets retirés).
- Suppression de compte complète dans son flux codé : sessions révoquées, effacement BD, purges secondaires au mieux, fichiers en file asynchrone, références de modération anonymisées, transfert de Tribus.
- Signalements, blocage/masquage, historique de modération et appels **codés** ; rôles et sanctions de Tribus hiérarchisés dans le code.

## Ce qui n'est pas établi (marqueurs conservés — décision requise)

Identité du responsable et contacts ; bases légales par traitement ; conformité légale des seuils d'âge par pays ; pays de transfert et activation réelle des prestataires (Brevo, embeddings externes…) ; conservation/sauvegardes ; autorité de contrôle et articulation RGPD / loi ivoirienne n°2013-450 ; responsabilité et droit applicable ; licence sur les contenus ; échelle de sanctions, délais de recours et de traitement des signalements ; charte des modérateurs ; politique désinformation ; périmètre de la modération automatisée.

## Registre de décision

La liste actionnable et hiérarchisée (8 bloquantes, 6 secondaires, avec risque en l'absence de réponse) est dans `docs/DECISIONS-AND-ACTIONS.md` (synthèse) et `docs/legal-research/DECISIONS_ATTENDUES.md` (détail). Les projets de politique de modération, procédure de signalement, application/recours et gouvernance des Tribus sont dans `docs/legal/` — **propositions non approuvées**.

## Position de prudence

Tant que les décisions bloquantes ne sont pas tranchées par un conseil, les trois documents doivent être présentés comme des **brouillons avancés en attente de validation** — jamais comme des textes juridiquement approuvés. C'est l'état actuel, visible dans les pages elles-mêmes (marqueurs en ambre).
