# Périmètre produit

## Objectif

Délimiter précisément ce qui est **dans** le périmètre de MyCultureMatch (démontré dans le code), ce qui est **partiel**, et ce qui est **hors périmètre ou seulement prévu** — pour éviter toute promesse excessive.

## Dans le périmètre (CONFIRMÉ dans le code)

- Comptes, inscription/onboarding, authentification (email OTP, Google, Apple), sessions.
- Profils culturels et réglages de visibilité/consentement champ par champ.
- Publications, commentaires, réactions, sondages, événements, stories ; fils personnalisés et populaires.
- Abonnements (followers/following, demandes pour profils privés), blocages, masquages.
- Tribus complètes : création, rôles (owner/modérateur/membre), règles propres, publications épinglées, événements, sanctions internes, signalements de tribu.
- Messagerie privée temps réel (Socket.IO), conversations, messages éphémères (temporels), réactions/épingles/accusés.
- Love : profils, préférences, likes/propositions, matchs, conversations dédiées, garde 18+ serveur.
- Découverte : recherche, exploration, suggestions, personnes à proximité, carte avec partage de position opt-in.
- Notifications in-app, paramètres de confidentialité par réglage.
- Personnalisation culturelle, mémoire relationnelle des conversations, embeddings (locaux par défaut, externes si configurés).
- Modération de base : signalements (utilisateur/post/commentaire/message/tribu), blocage, anti-spam messages, limitation de débit, file de scan `moderation.scan`.
- Droits utilisateurs dans l'application : export JSON de ses données (plafonné à 10 000 éléments/liste), suppression de compte complète (effacements BD + purges secondaires au mieux + fichiers asynchrones).
- Documents publics : CGU (`/conditions`), Privacy Policy (`/confidentialite`), Règles de la communauté (`/regles`) + sections d'aide.

## Partiel (mécanisme présent, portée ou activation non établie)

- Modération automatisée des contenus : file `moderation.scan` réelle, couverture exacte du worker non auditée ligne à ligne — ne jamais la présenter comme exhaustive.
- Prestataires externes : Brevo (intégration codée), Sentry, tuiles cartographiques, avatars DiceBear, OAuth — activation en production **à confirmer** par la configuration.
- Fournisseur d'embeddings externe : codé et conditionné par variables d'environnement ; **non démontré comme activé**.
- Recommandations avancées : plans d'algorithmes détaillés dans `docs/` ; l'implémentation exacte de chaque réglage doit être re-vérifiée avant toute affirmation.

## Hors périmètre / prévu (PRÉVU ou NON VÉRIFIÉ)

- Appels voix/vidéo (plan documentaire `VOICE_VIDEO_PLAN.md`) — non démontré implémenté.
- Monétisation / abonnements payants (`MONETIZATION_PLAN.md`) — non démontré.
- Toute affirmation de chiffrement de bout en bout de la messagerie — NON VÉRIFIÉ, explicitement non revendiquée.
- Applications mobiles natives — le dépôt contient un frontend web ; aucune application native n'y a été établie.

## Frontières de responsabilité

La plateforme fournit les outils, la gouvernance technique et les droits dans l'application ; les membres restent responsables de leurs contenus. Les documents publics (CGU/Privacy/Règles) décrivent ces frontières — avec leurs marqueurs juridiques non soldés (registre des validations), ce qui doit être dit à tout partenaire ou auditeur externe.
