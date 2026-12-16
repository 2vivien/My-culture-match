# Présentation produit

## Le récit en une page

**Problème.** Les liens culturels sont noyés dans le bruit des plateformes généralistes : on y suit des contenus, rarement des communautés gouvernées ; et les rencontres y confondent social et amoureux, sans prise réelle sur qui peut approcher.

**Besoin.** Des espaces où la culture est un point de connexion — et où la personne garde la main : qui me trouve, qui me suit, qui m'aime sur Love, qui peut m'écrire, qui voit ma position.

**Solution.** MyCultureMatch combine profils culturels déclaratifs, Tribus gouvernées, messagerie privée temps réel, Love séparé du suivi (18+, double consentement), carte de proximité volontaire et mémoire relationnelle qui aide à retrouver le fil des échanges.

**Utilisateurs.** Diasporas et personnes multiculturelles, personnes mobiles, curieux d'autres cultures, chercheurs de rencontres dans un cadre consenti, animateurs de communautés.

**Fonctionnement.** Inscription (email OTP ou OAuth) et onboarding culturel ; réglages de visibilité appliqués côté serveur ; publications dans le fil et les Tribus ; conversations protégées (blocage prioritaire, anti-spam) ; Love par propositions mutuelles ; localisation opt-in temporaire ; export et suppression en libre-service.

**Architecture.** Frontend React 19/Vite ; backend Hono modulaire (36 modules) adossé à PostgreSQL, Redis, Meilisearch et MinIO ; traitements asynchrones BullMQ (fanout, index, médias, modération, emails, moteur culturel).

**Données & sécurité.** Données déclaratives et communications stockées dans l'infrastructure propre ; exports plafonnés et documentés ; suppression complète mais différée pour les fichiers ; aucune promesse de chiffrement de bout en bout ni d'anonymisation absolue.

**Responsabilités.** Les membres répondent de leurs contenus ; la plateforme fournit les outils, la gouvernance technique et les droits dans l'application ; les Tribus sont gouvernées par leurs owners/modérateurs sous supervision plateforme.

**Limites.** Documents juridiques en brouillons avancés avec marqueurs explicites ; validation légale et exploitation publique en cours de construction ; périmètre de la modération automatisée partiel.

**Perspectives.** Trancher les décisions juridiques et de gouvernance, committer l'existant proprement, éprouver sauvegardes et support, puis lancer par étapes mesurables.

## Pour aller plus loin

Chaque macro-étape ci-dessus est détaillée et sourcée dans les dossiers 01–06 ; l'index maître (`docs/MASTER-DOCUMENTATION-INDEX.md`) organise la lecture complète.
