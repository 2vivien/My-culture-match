# Localisation et carte de proximité

## Objectif

Décrire la fonctionnalité de géolocalisation : activation volontaire, réglages de précision/d'audience/durée, mode fantôme, liens de partage — et ses limites honnêtes.

## Fonctionnement (CONFIRMÉ)

- **Opt-in strict** : la position n'est collectée que si le membre active le partage dans la carte. Sans activation, aucune position n'est transmise pour la découverte.
- **Réglages choisis par l'utilisateur** : précision du partage (y compris réduite/obfusquée), audience, expiration. Une position est considérée périmée après **5 minutes** sans nouveau signal.
- **Mode fantôme** : permet d'utiliser la carte sans apparaître aux autres.
- **Liens de partage** : des liens de partage de position révocables existent (`modules/location/map-share-links.*`, révocation par le propriétaire, jeton opaque en URL).
- **Présence** : la présence en ligne (clé technique renouvelée pendant l'activité) expire après 2 minutes sans activité — distincte de la position.

## Usages

- **Personnes à proximité** : découvrir des membres proches (sous réserve des réglages réciproques de découverte et de localisation).
- **Ancrage local des Tribus et événements**, lorsque les membres choisissent de partager leur position.
- **Liens partagés** vers une position, pour un rendez-vous ou un événement, révocables à tout moment par leur émetteur.

## Ce que ce n'est pas

- **Pas une anonymisation absolue** : une position même approximative peut être ré-identifiable en contexte (adresse connue, routine, recoupements). Les documents publics le disent explicitement ; les fiches `04-data-security/04-LOCATION-PRIVACY.md` le détaillent.
- **Pas un pistage continu** : le partage est volontaire, temporaire et réglable ; sans activation ni signal frais, la position est périmée.
- **Pas une géolocalisation d'arrière-plan** démontrée au-delà des mécanismes décrits ci-dessus.

## Exemple concret

Yuki active le partage avec une précision réduite et une audience « personnes à proximité », pour une heure, le temps d'un événement de sa Tribu. Les membres proches de la Tribu la voient approximativement ; après expiration ou passage en mode fantôme, elle disparaît de la carte. Un lien de partage qu'elle avait envoyé à un ami est révoqué depuis ses réglages dès la fin de l'événement.

## Vigilance

- Toute communication publique doit éviter les termes « anonyme » ou « invisible » sans les réserves ci-dessus.
- Les tuiles cartographiques sont servies par OpenFreeMap (prestataire identifié ; activation/pays à confirmer, V-04/V-16).
