# Carte Instagram - phase 2 (reactions et lieu)

Document de report pour les deux fonctions mises de cote le 19 decembre 2026 :
les reactions sur les presences et le quartier/ville affiche dans le tiroir.
La phase 1 (tiroir des amis filtrable, horodatage relatif, bouton de statut de
partage en haut a droite, expiration 24 h) est deja en production. Ce document
decrit exactement quoi ajouter ensuite, sans changer le reste.

## 1. Reactions rapides (petit coeur)

Principe garde de la specification initiale : sur la carte, taper sur le coeur
envoie un signal leger, sans polluer la carte ni ouvrir de conversation.

Table a ajouter par migration manuelle (prochain indice libre dans
backend/drizzle/meta/_journal.json, apres 0061, sans lancer drizzle-kit
generate) :

```sql
CREATE TABLE map_checkin_reactions (
  checkin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji VARCHAR(8) NOT NULL DEFAULT '❤️',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (checkin_user_id, sender_id)
);
```

Regles metier :

- Une reaction par personne et par presence (PK composite). Le bouton coeur
  est un bascule : si la reaction existe, on la retire ; sinon on la cree.
- Refuser l'auto-reaction (sender_id = checkin_user_id).
- Verifier avant d'enregistrer que le check-in cible est encore actif
  (expires_at dans le futur) et visible pour l'expediteur, avec les memes
  controles que la liste des presences (visibilite, amitie mutuelle, blocages).
- Supprimer les anciennes reactions des qu'une personne republie un nouveau
  check-in (la nouvelle position repart de zero).
- Supprimer aussi les reactions quand le check-in expire : les reactions
  referencent la table users, pas la ligne du check-in, donc la suppression
  du check-in expire ne les efface pas toutes seules. Il faut un DELETE
  explicite dans la purge d'expiration, avant de supprimer les check-ins
  expires.

API et affichage prevus :

- POST /api/location/checkins/:userId/reaction : bascule la reaction.
- DELETE /api/location/checkins/:userId/reaction : retire la reaction
  (idempotent).
- Le DTO de chaque presence expose reactedByMe (booleen) et reactionCount.
- Dans le tiroir des amis, un coeur a droite de chaque ligne : plein si
  reactedByMe, contour sinon, compteur affiche a cote si superieur a zero.

## 2. Quartier / ville dans le tiroir

Objectif : sous le nom d'une personne dans le tiroir, afficher le quartier ou
la ville de sa presence, par exemple « SoHo, New York ».

Backend prevu :

- Nouvelle colonne place_label VARCHAR(80) sur map_checkins, ajoutee par la
  meme migration manuelle que les reactions (ou une migration separee).
- Au moment de la publication du check-in (PUT/POST check-in), faire un
  reverse geocoding une seule fois : coordonnees vers quartier/ville, puis
  stocker le libelle dans place_label. Le service de geocodage existe deja
  (backend/src/modules/location/geocode.service.ts, Nominatim) : ajouter une
  fonction reverse sur le meme modele (endpoint /reverse, zoom ville,
  cache 24 h, echec silencieux qui renvoie null pour ne jamais bloquer la
  publication).
- Le DTO de presence expose placeLabel (chaine ou null). Quand il est absent,
  le tiroir n'affiche simplement rien a cette place.

Front prevu :

- Dans chaque ligne du tiroir : avatar, nom, puis placeLabel en texte
  secondaire avec l'horodatage relatif, puis la note si elle existe.
- Aucun changement aux marqueurs de la carte.

## Ordre d'integration conseille

1. Migration + schema des reactions et de place_label.
2. Reverse geocoding a la publication + placeLabel dans le DTO.
3. Route de reaction (bascule) + nettoyage a la republication et a l'expiration.
4. reactedByMe et reactionCount dans le DTO de liste.
5. Coeur dans le tiroir et affichage du lieu, puis tests cibles.
