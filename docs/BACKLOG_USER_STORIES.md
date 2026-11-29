# Backlog — User stories & critères d'acceptation

> Dérivé des épics restants (M1–M4). Chaque story inclut des critères d'acceptation vérifiables (eval stories).

## M1 — Production readiness (restants)

### US-118 — Stockage objet S3 managé
- **En tant que** ops, **je veux** pointer le backend vers un bucket S3 managé (AWS/Scaleway/OVH) **afin** de reconstruire une pile de prod.
- **Critères** : `MINIO_ENDPOINT`/credentials pointent vers S3 ; `docker-compose.prod.yml` sans MinIO ; CI smoke vert ; docs mises à jour.
- **Eval** : `docker compose -f docker-compose.prod.yml up` télécharge l'image backend et démarre ; `/health/ready` ok.

### US-119 — Rejouer migrations 0020–0033 sur base jetable
- **En tant que** dev, **je veux** rejouer les migrations sur une copie de prod **afin** de détecter les conflits.
- **Critères** : script documenté ; `user_location_settings` déjà existante gérée ; aucune erreur.
- **Eval** : `npm run migrate` sur dump anonymisé → exit 0.

### US-61 — Régénérer snapshots Drizzle 0011–0019
- **En tant que** dev, **je veux** des snapshots à jour **afin** que `drizzle-kit generate` ne produise plus de diff parasite.
- **Critères** : snapshots 0011–0019 présents ; `npm run migrate:generate` → aucun diff.
- **Eval** : commande idempotente.

## M2 — Love & Friend-Maps (restants)

### US-53 — Extraction LLM des critères Love
- **En tant que** utilisateur, **je veux** que mes critères soient extraits par IA **afin** d'obtenir une sélection pertinente.
- **Critères** : schéma Zod validé ; repli déterministe ; LLM ne choisit jamais les personnes ; aucune donnée sensible inférée ; timeout mesuré.
- **Eval** : tests unitaires `love.ai.test.ts` verts ; injection de prompt ignorée.

### US-48 — Parcours Friend E2E
- **En tant que** QA, **je veux** un scénario Playwright réel **afin** de valider le flux Friend.
- **Critères** : suggestion → demande → acceptation → compagnon → carte, incluant refus et blocage.
- **Eval** : test Playwright sur API réelle passe en CI.

## M3 — Communauté (restants)

_(aucun restant — M3 à 0)_

## M4 — Lancement beta

### US-11 — Boucle MVP complète
- **En tant que** nouvel utilisateur, **je veux** onboarding → découverte → match → connexion → chat → retour.
- **Critères** : parcours complet sans erreur ; états vides/erreurs gérés ; skeletons ; pagination ; analytics funnel.
- **Eval** : E2E `app.spec.ts` verts.

### US-26 — Beta launch gate
- **En tant que** produit, **je veux** une checklist objective go/no-go.
- **Critères** : gate produit (signup→chat), technique (CI, migrations, monitoring, backups, rate limits, WebSocket), opérationnel (modération, support, runbook, ToS/Privacy).
- **Eval** : tous les items cochés.

### US-13 — Analytics & funnel produit
- **En tant que** produit, **je veux** mesurer activation, match rate, acceptance, first-message, conversation, retention, abuse.
- **Critères** : événements instrumentés (signup, onboarding, profile, explore, match, connection, message, report/block, retention D1/D7/D30).
- **Eval** : dashboard affiche les KPIs.

### US-8 — Culture Cards & découverte éducative
- **En tant que** utilisateur, **je veux** découvrir des Culture Cards (faits, traditions, cuisine, musique, langues, histoire) **afin** d'apprendre.
- **Critères** : cards avec sources ; sauvegarde/partage ; feed/explore alimentés ; recommandations selon intérêts.
- **Eval** : page Explore affiche des cards ; test de sauvegarde.

### US-7 — Langues & profil interculturel
- **En tant que** utilisateur, **je veux** renseigner mes langues (parlées, niveau, maternelle, apprises, à pratiquer, préférées) **afin** d'améliorer le matching.
- **Critères** : langues disponibles dans onboarding, profil, recherche, matching, chat.
- **Eval** : filtre par langue fonctionne ; match score intègre les langues.

### US-15 — Communication voix/vidéo
- **En tant que** utilisateur, **je veux** appeler en audio/vidéo **afin** de communiquer plus richement.
- **Critères** : WebRTC signaling, présence/disponibilité, permissions, historique minimal, block/report pendant l'appel, privacy controls.
- **Priorité** : ne pas lancer avant texte + T&S + stabilité.

### US-14 — Traduction & assistance interculturelle
- **En tant que** utilisateur, **je veux** traduire un message à la demande **afin** de surmonter la barrière linguistique.
- **Critères** : détection de langue, affichage original+traduction, glossaire/contexte, préférences, gestion erreurs/coûts, pas d'envoi inutile de conversations privées.
- **Eval** : traduction fonctionne ; fournisseur documenté.

### US-16 — Monétisation & plan premium
- **En tant que** produit, **je veux** définir une monétisation compatible avec la mission.
- **Critères** : options étudiées (matching avancé, filtres, boost anti-spam, traduction/IA premium, événements, abonnement) ; pas de dégradation de l'expérience gratuite ; métriques conversion/ARPU/churn/coût.
- **Eval** : plan documenté et validé.

### US-17 — Stratégie de lancement & cold-start
- **En tant que** produit, **je veux** résoudre le cold-start par niche concentrée (corridor francophone Afrique de l'Ouest + diaspora), puis expansion.
- **Critères** : liquidité du matching par ville/culture/langue ; KPI utilisateurs actifs par segment ; temps jusqu'au premier match utile.
- **Eval** : premier segment atteint la liquidité cible.

### US-26 — (voir Beta launch gate)

## M1 — restants (rappel)

- US-118, US-119, US-61 (voir ci-dessus).

## M2 — restants (rappel)

- US-53, US-48 (voir ci-dessus).
