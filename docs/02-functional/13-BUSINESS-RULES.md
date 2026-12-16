# Règles métier transverses

## Objectif

Consolider les règles qui gouvernent plusieurs modules, pour servir de référence unique aux revues produit, technique et juridique.

## Règles d'accès et d'âge

| Règle | Mécanisme | Statut |
|---|---|---|
| Service réservé aux ≥ 16 ans | `MIN_AGE=16` back + schéma front ; refus `UNDERAGE` | CONFIRMÉ (code) ; conformité légale À CONFIRMER (V-03) |
| Love réservé aux ≥ 18 ans | `LOVE_MIN_AGE=18`, contrôles d'admissibilité et de swipe côté serveur | CONFIRMÉ |
| Visiteur : accès limité | Fil public, recherche, profils publics consultables, documentation ; sinon retour accueil + modale d'authentification | CONFIRMÉ (`App.tsx`, garde + routeur) |

## Règles de consentement (enforcement serveur)

- Matrice de visibilité par réglage (découverte, demandes de suivi, likes Love, contact, profil, photos, pays, situation) — l'interface n'est qu'un panneau de contrôle ; le serveur refuse les interactions non autorisées (`CONSENT_TRUST_SAFETY.md:3-15,36`).
- **Blocage prioritaire** : il révoque l'accès aux conversations et prime sur toute autorisation.
- **Séparation des plans** : Follow ≠ Love ; un match n'affecte ni les compteurs ni les relations de suivi.
- **Contact par défaut restreint** : seuls les amis peuvent initier une conversation (défaut constaté).

## Règles communautaires et de modération

- Règles de plateforme : Règles de la communauté (`/regles`) + CGU ; règles propres aux Tribus définies par leur owner, subordonnées aux règles globales.
- Hiérarchie des sanctions de tribu codée (modérateur → membres ; owner → tous ; sanctions d'autrui levables par l'owner ou leur auteur).
- Signalement possible sur utilisateur, publication, commentaire, message, tribu et publication de tribu ; examen par les modérateurs de tribu puis la plateforme (liste admin codée).
- Anti-spam des messages sortants et limitation de débit (code) ; file `moderation.scan` pour certains contenus (périmètre partiel).
- **Non promis** : délais de traitement, échelle publique des sanctions, canal de recours — marqueurs conservés tant que la décision n'est pas prise (V-10 à V-15).

## Règles de données

- Export personnel plafonné (10 000/liste), secrets retirés, messages envoyés uniquement.
- Suppression : révocation immédiate des sessions ; effacement BD ; purges secondaires « au mieux » ; fichiers médias en file asynchrone avec réessais ; références de modération conservées de façon anonymisée ; transfert des tribus owned.
- Présence et position : durées courtes codées (présence 2 min, position périmée à 5 min sans signal).

## Règles de cohérence documentaire

- Trois documents publics distincts et renvoyés les uns aux autres : CGU (contrat) ≠ Règles (conduite) ≠ Privacy (données). Toute modification de l'un doit être répercutée dans les renvois des deux autres.
- Aucune affirmation publique d'E2EE, d'anonymisation absolue, de modération exhaustive ou d'exhaustivité d'export sans preuve technique nouvelle.
