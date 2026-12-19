# Confidentialité de la localisation

## Objectif

Expliquer les mécanismes de protection de la localisation et, surtout, leurs limites — pour éviter toute promesse d'anonymat.

## Mécanismes en place (CONFIRMÉ)

- **Opt-in** : rien n'est collecté tant que le partage n'est pas activé par l'utilisateur.
- **Précision réglable** : l'utilisateur choisit le niveau de précision exposé (y compris réduite/obfusquée).
- **Audience choisie** : qui peut voir la position (réglages de visibilité de la carte).
- **Expiration** : partage temporaire, position périmée après 5 minutes sans signal ; liens de partage révocables par leur émetteur.
- **Mode fantôme** : présence masquée tout en utilisant le service.
- **Présence distincte** : la présence en ligne expire après 2 minutes sans activité et ne révèle pas une position.

## Limites honnêtes (à répéter dans toute communication)

- **Pas d'anonymisation absolue** : une position approximative peut être ré-identifiable par recoupement (domicile connu, trajets habituels, contexte d'un événement). Les documents publics le disent explicitement.
- **Précision ≠ protection totale** : réduire la précision diminue le risque sans l'annuler ; les autres membres peuvent déduire des zones fréquentées à partir d'activités publiques (participation à un événement de Tribu, par exemple).
- **Tuiles externes** : l'affichage de la carte utilise OpenFreeMap — la zone consultée transite vers ce service (données techniques de session) ; pays/conditions à confirmer (V-04).
- **Liens partagés** : un lien de partage est un jeton donnant accès à une position tant qu'il n'est pas révoqué et tant que le partage sous-jacent est actif ; les membres doivent être formés à les révoquer.

## Recommandations d'usage (reprendre dans les supports utilisateurs)

Activer le partage seulement le temps nécessaire, au niveau de précision minimal suffisant, révoquer les liens après usage, préférer le mode fantôme en exploration, ne jamais partager sa position précise dans une conversation avec un inconnu.

## Références

Privacy Policy §4 et §10 ; Règles §5 ; code : `backend/src/modules/location/`, `geo/` ; registre V-04/V-16 pour prestataire cartographique.
