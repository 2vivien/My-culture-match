# Cadrage des features M8 (#225–#228)

> Document de cadrage produit, rédigé après vérification du code réel (13 déc. 2026).
> Ces quatre tickets sont des **roadmap features** rédigées en une ligne, sans critères
> d'acceptation. Ce document les cadre : périmètre honnête, modèle économique, tranches,
> risques et décisions à prendre. **Rien n'est implémenté à ce jour** — voir l'état réel ci-dessous.
> Le plan monétisation existant reste `docs/MONETIZATION_PLAN.md` (options étudiées, à valider) ;
> `docs/ROADMAP.md` ne mentionne que l'étude de monétisation (US-16).

## État réel vérifié (code de `main`)

| Feature | Existant | Manquant |
| --- | --- | --- |
| #226 Premium | Quotas serveur (recherches Love quotidiennes, remboursées si vides), limites d'upload, abonnements tribu | Aucun flag premium, aucune table d'abonnement, **aucun provider de paiement** (ni Stripe, ni checkout, ni webhooks) |
| #227 Awards | Compteurs et karma existants ; opt-out envisageable via les réglages de communauté | Aucun système d'attribution, aucun inventaire, aucune monnaie (la boutique Flag Wars est **simulée** et hors économie réelle) |
| #228 Promoted posts | Ranking Culture Engine, ciblage tribu/sujet/localisation déjà utilisés par le feed et Love | Aucun concept de sponsorisé : pas de marquage, pas d'insertion payante, pas de mesure publicitaire |
| #225 App platform | Workers BullMQ en process unique, crons, Redis, événements temps réel | Aucun runtime d'apps tierces : pas de sandbox, pas de permissions par app, pas de KV scopé, pas de scheduler exposé |

## Principes directeurs

1. **Pas de simulé vendu comme réel.** Toute tranche livrée doit fonctionner de bout en bout
   côté serveur, ou être explicitement étiquetée prototype (leçon du ticket #365, Flag Wars).
2. **Le paiement est un chantier juridique autant que technique** : provider, prix, TVA/zone,
   CGV, remboursement, annulation, facturation. Rien de tout cela n'existe ; il doit être
   décidé avant la première ligne de code « premium ».
3. **Réutiliser l'existant** : quotas Love, crons, modération, ranking, rate limiting anti-spam.
4. **Mesurer avant de généraliser** (repris de `MONETIZATION_PLAN.md`) : conversion, ARPU,
   churn, coût IA — par feature, jamais en impression.

## Ordre recommandé

| Priorité | Ticket | Pourquoi |
| --- | --- | --- |
| 1 | #226 Premium | Revenu direct ; s'appuie sur des quotas déjà en place ; périmètre technique borné |
| 2 | #227 Awards (free-first) | Engagement/réputation sans paiement ; la partie payante attend le premium |
| 3 | #228 Promoted posts | Exige une audience et un inventaire ; touche au ranking (risque de dégradation du feed) |
| 4 | #225 App platform | Plus gros chantier (sandbox, modèle de menace, écosystème) ; ne doit pas bloquer le reste |

---

## #226 — Premium subscription

**Objectif.** Un abonnement payant qui relève les limites et débloque les filtres avancés
(premium matching, déjà listés dans `MONETIZATION_PLAN.md`).

**Périmètre v1 honnête**

- Flag serveur `is_premium` + date d'expiration, source de vérité unique côté backend
  (jamais un simple état client).
- Avantages **déjà mesurables par le serveur** : quota de recherches Love relevé
  (aujourd'hui quotidien et remboursé si vide), limites d'upload relevées, filtres avancés.
- Activation uniquement via webhook **signé** du provider de paiement (idempotent) ;
  aucun bouton « activer premium » côté client.

**Hors périmètre v1** : packs à vie, cadeaux d'abonnement, multi-devises au-delà de ce que
le provider fournit, remboursement automatisé (manuel via le portail provider).

**Modèle économique.** Abonnement mensuel/annuel (prix à décider), marges après commission
provider ; coût IA des fonctions premium à mesurer avant d'ouvrir (cf. `MONETIZATION_PLAN.md`).

**Anti-abus.** Idempotence des webhooks, vérification de signature, expiration serveur,
pas d'avantage premium rétroactif gratuit.

**Tranches**

- **T1 — Données et quotas (sans paiement)** : colonne/table d'abonnement, `is_premium`
  dérivé serveur, quotas relevés appliqués dans Love et uploads, activation manuelle admin.
  *Valeur : vérifie que les avantages sont réels et mesurables avant de vendre quoi que ce soit.*
- **T2 — Paiement** : checkout provider, webhooks signés/idempotents, annulation et
  expiration automatique, tests de rejeu de webhook.
- **T3 — Expérience** : page d'abonnement web (statut serveur confirmé, erreurs visibles),
  portail de gestion, badge discret.
- **T4 — Mesure** : conversion essai→payant, churn, coût IA par utilisateur premium.

**Risques.** Légal (CGV, TVA selon pays, droit de rétractation), charge de support,
faux webhooks. **Go/no-go** : décision provider + prix + CGV validées avant T2.

## #227 — Awards free + paid

**Objectif.** Des récompenses sociales attachées aux posts/commentaires, anonymat optionnel,
désactivables par communauté.

**Périmètre v1 honnête : free-first.** Awards gratuits bornés (rate limiting existant),
attribution tracée, opt-out par communauté via les réglages existants. La partie payante
attend le premium (#226 T2) — **pas de monnaie inventée ni de réutilisation de la boutique
simulée Flag Wars**.

**Modèle économique.** v1 gratuite (engagement) ; monétisation seulement après #226,
sous forme d'inventaire d'awards inclus dans l'abonnement ou vendus à l'unité par le même provider.

**Anti-abus.** Plafonds par utilisateur/cible/jour, interdiction de s'auto-attribuer,
journal d'attribution, opt-out communauté respecté dans les requêtes de lecture.

**Tranches**

- **T1 — Modèle free** : table d'attribution (award, cible post/commentaire, auteur, anonyme),
  opt-out communauté, affichage déterministe, tests d'idempotence.
- **T2 — Bornes anti-spam** : quotas et modération des attributions abusives.
- **T3 — Payant** : seulement après #226 T2 ; prix et inventaire à décider.

**Risques.** Inflation de réputation sans valeur, brigading. **Go/no-go** : T1 sans T3 est
assumable seul ; ne pas lancer T3 avant le premium.

## #228 — Promoted posts

**Objectif.** Des posts sponsorisés natifs dans les tribus, ciblés par communauté, sujet,
intérêt ou localisation — sans casser la confiance dans le ranking.

**Périmètre v1 honnête**

- Marquage **obligatoire et visible** « Sponsorisé » sur tout contenu promu.
- Insertion bornée : au plus 1 post promu par N résultats (le ranking organique reste
  majoritaire), jamais dans les fils « Following » privés.
- Ciblage limité aux dimensions déjà présentes : tribu, sujet (tags culturels), localisation.
  Pas de ciblage par profil fin sans base légale explicite.
- Souhold modération : un post promu passe par la modération existante avant diffusion.

**Modèle économique.** Facturation au CPM ou forfait par campagne via le provider du premium ;
mesure d'impression/clic côté serveur (le route d'impressions Love est un précédent acceptable).

**Anti-abus.** Plafond d'insertion, exclusion des communautés opt-out, pas de promotion de
contenu déjà signalé, journal d'audit des campagnes.

**Tranches**

- **T1 — Marqué et mesuré, organique** : champ `promoted` + marquage UI + métriques
  d'impression, activation manuelle admin uniquement (aucune vente).
- **T2 — Insertion bornée** dans le ranking avec budget d'insertion et opt-out communauté.
- **T3 — Campagnes self-service** : création, ciblage, paiement (dépend de #226 T2).

**Risques.** Dégradation de la pertinence perçue, conformité « publicité » (mention claire).
**Go/no-go** : T1/T2 possibles avant paiement ; T3 exige #226 T2 et une règle de divulgation validée.

## #225 — App platform (type Devvit)

**Objectif.** Des applications installables par tribu : déclencheurs sur événements,
tâches planifiées, stockage clé-valeur isolé.

**Constat.** C'est le chantier le plus lourd des quatre : un runtime tiers sûr (sandbox,
permissions, quotas, isolation des données) dans une architecture aujourd'hui mono-processus
(workers BullMQ internes). Aucune brique n'existe.

**Périmètre v1 honnête : pas d'apps tierces ouvertes.** D'abord des « apps internes » sur la
même mécanique (triggers sur événements existants, scheduler via les crons existants,
KV scopé par tribu via Redis/Postgres), avec un modèle de menace écrit **avant** le code.

**Tranches**

- **T0 — Étude (sans code)** : modèle de menace, surface d'API minimale, isolation des données,
  quotas, cycle de vie (install/désinstall).
- **T1 — Socle interne** : KV scopé par tribu + scheduler réutilisant les crons,
  journal d'exécution, tests d'isolation entre tribus.
- **T2 — Triggers first-party** : 2–3 apps internes réelles (ex. digest hebdomadaire de tribu)
  prouvant le socle en production.
- **T3 — Tiers** : uniquement sur décision produit séparée (revue de sécurité, modération d'apps).

**Risques.** Sécurité (exécution de code tiers), abus, support. **Go/no-go** : T0 est un
prérequis ; ne jamais sauter directement à T3.

---

## Décisions requises avant #226 T2 (et donc avant tout revenu)

1. Provider de paiement (checkout, webhooks signés, portail de gestion) et frais associés.
2. Prix (mensuel/annuel, zones, taxes) — le plan actuel n'en fixe aucun.
3. Cadre légal : CGV, politique de remboursement, droit de rétractation, mentions obligatoires.
4. Traitement des données : ce que les webhooks conservent (conserver le minimum, cf. #380).

## Références

- `docs/MONETIZATION_PLAN.md` — options de monétisation à valider, métriques à mesurer.
- `docs/ROADMAP.md` (US-16) — étude de monétisation.
- `docs/BETA_LAUNCH_GATE.md` — aucune ligne paiement/légal au gate : à ajouter avant tout lancement payant.
- Tickets : #225 (app platform), #226 (premium), #227 (awards), #228 (promoted posts).
