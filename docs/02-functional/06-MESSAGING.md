# Messagerie privée

## Objectif

Décrire la messagerie de MyCultureMatch : conversations, temps réel, protections, messages temporels et mémoire relationnelle associée.

## Fonctionnement (CONFIRMÉ)

- **Conversations** entre participants identifiés, avec messages texte et médias, réactions, épingles et accusés de lecture.
- **Temps réel** : les messages sont transmis via Socket.IO (adaptateur Redis) ; l'interface se resynchronise via REST à chaque signal — le temps réel est un signal d'invalidation, la base fait foi. La connexion temps réel démarre uniquement avec une session restaurée et indépendamment de la fenêtre de chat ouverte.
- **Stockage** : les messages sont conservés en base de données tant que les comptes existent ; l'export personnel ne comprend que les messages **envoyés** par la personne (plafond 10 000).
- **Initiation protégée** : par défaut, seuls vos amis peuvent initier une nouvelle conversation avec vous ; le blocage coupe immédiatement tout accès aux conversations en tête-à-tête et prime sur tous les réglages.
- **Protections serveur** : limitation de débit sur les messages sortants et contrôles anti-spam (doublons, liens excessifs, mentions, motifs promotionnels) — `CONSENT_TRUST_SAFETY.md:31-32`.
- **Mémoire relationnelle** : la messagerie déclenche une actualisation du service de mémoire (phases, thèmes, vecteurs) — voir `10-AI-FEATURES.md` et `04-data-security/03-AI-AND-PERSONAL-DATA.md`.

## Messages temporels

Certains messages ont une durée de vie limitée (module `temporal-messages`) : ils sont supprimés à expiration, y compris leurs médias référencés lors de la suppression de compte (recensement dédié dans le service de compte). Les **capsules relationnelles** suivent le même recensement.

## Ce que la messagerie n'est pas

- **Pas de chiffrement de bout en bout démontré** : aucune preuve technique n'a été établie dans le dépôt ; les documents publics ne le revendiquent pas. Les messages sont stockés dans l'infrastructure de la plateforme.
- Pas d'appels voix/vidéo démontrés (plan documentaire `VOICE_VIDEO_PLAN.md` — PRÉVU).

## Exemple concret

Deux membres suivis mutuellement entament une conversation. Les messages partent en temps réel ; si l'un envoie six liens identiques en quelques secondes, l'anti-spam le bloque côté serveur. L'autre peut bloquer le compte depuis la conversation : l'accès est révoqué immédiatement, et tout nouveau contact — y compris via un autre réglage — reste refusé tant que le blocage dure.

## Limites

- La mémoire relationnelle analyse les messages de conversations concernées : portée et activation à confirmer pour l'exploitation (voir fiche IA).
- Les accusés de lecture et la présence sont des données techniques à courte durée (présence : 2 minutes sans activité).
