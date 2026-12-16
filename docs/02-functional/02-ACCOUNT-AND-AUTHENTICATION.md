# Comptes et authentification

## Objectif

Expliquer comment un visiteur devient membre, comment il se connecte, et quelles règles d'âge et de session s'appliquent — à partir du code.

## Création de compte et onboarding

Trois voies d'entrée coexistent (CONFIRMÉ) :

- **Email + code temporaire (OTP)** : un code à usage unique est envoyé par email (5 minutes de validité) et échangé contre une session. C'est le parcours principal documenté dans l'application (« Continuer avec l'email »).
- **Google / Apple** : boutons « Continuer avec Google/Apple » (OAuth) — intégration codée ; activation par identifiants d'environnement, donc **PARTIELLEMENT CONFIRMÉ** côté exploitation.
- **Onboarding guidé** : après inscription, un parcours recueille les informations culturelles (origine, langues, pays, intention, situation) et les réglages initiaux. L'âge est calculé depuis la date de naissance déclarée et contrôlé (voir ci-dessous).

## Règles d'âge (divergence résolue par le code)

| Règle | Mécanisme | Statut |
|---|---|---|
| Accès général ≥ 16 ans | Schéma frontend `onboarding.schemas.ts:85` (`min(16)`), constante backend `MIN_AGE=16` (`shared/utils/age.ts:2`), refus `UNDERAGE` (`users.service.ts:278`, `onboarding.service.ts:117`) | CONFIRMÉ |
| Love ≥ 18 ans | `LOVE_MIN_AGE=18` (`love/love.rules.ts:3`), contrôles dans l'admissibilité, les propositions et les conversations (`love.admissibility.ts:27-36`, `love.swipe.ts:42`) | CONFIRMÉ (serveur) |
| Documents techniques mentionnant 18 ans pour tout le service | Divergence relevée entre docs internes et code | CONTRADICTOIRE (documents) — à aligner ; la conformité légale des seuils reste **à valider** (V-03) |

## Sessions

- Session persistante (7 jours) portée par un jeton ; révocation possible — notamment lors de la suppression de compte (`revokeAllUserSessions`, `auth/session.service.ts:91`).
- La restauration de session au chargement est silencieuse ; un visiteur non connecté conserve l'accès au fil public, à la recherche, aux profils publics consultables et à la documentation (`/confidentialite`, `/conditions`, `/regles`), le reste étant ramené à l'accueil où la connexion s'ouvre en modale.

## Scénario type

1. Aïcha arrive sur la page d'accueil, choisit « Continuer avec l'email », reçoit un code (Brevo si configuré), le saisit, puis complète l'onboarding : date de naissance (≥ 16 ans vérifié), langues, pays, racines culturelles.
2. Son compte est créé avec des réglages de visibilité par défaut (découverte : tout le monde ; contact : amis uniquement, etc. — voir `03-USER-PROFILES`).
3. Elle peut ensuite activer Love — refusé tant qu'elle a moins de 18 ans, avec message côté serveur.

## Limites et points de vigilance

- L'âge repose sur la **date de naissance déclarée** : aucune vérification d'identité documentaire n'a été établie dans le dépôt.
- L'envoi des codes dépend d'un prestataire email (Brevo intégré au code) — activation prod à confirmer (V-16).
- La suppression de compte révoque les sessions immédiatement, mais le nettoyage des fichiers est asynchrone (voir `04-data-security/07-DATA-EXPORT-AND-DELETION.md`).

## Références

Code : `backend/src/modules/auth/`, `onboarding/`, `users/users.service.ts:278` ; front : `components/auth/`, `components/onboarding/`, `lib/onboarding.schemas.ts`. Règles publiques : CGU §3, Privacy §3, Règles §4.
