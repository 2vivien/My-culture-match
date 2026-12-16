# Découverte : recherche, exploration et suggestions

## Objectif

Expliquer comment les membres trouvent des personnes, des contenus et des communautés — et le rôle du moteur culturel dans ces propositions.

## Surfaces de découverte (CONFIRMÉ)

- **Recherche** : personnes, publications et Tribus, indexées via Meilisearch (file `search.index` pour les mises à jour d'index).
- **Explorer** : contenus et communautés mis en avant, par thèmes culturels.
- **Suggestions de personnes** : profils proposés selon éligibilité (âge ≥ seuil du service, réglages de découverte des deux côtés) — l'éligibilité est filtrée côté serveur avant toute présentation.
- **Personnes à proximité** : carte et listes fondées sur la localisation partagée volontairement (fiche `09-LOCATION-FEATURES.md`).
- **Partages publics** : liens `/partage/:token` consultables sans compte, avec jeton opaque et page autonome sans chrome applicatif.

## Moteur culturel et personnalisation

Le module `culture-engine` calcule des scores d'affinité culturelle (vecteurs profil/post, embeddings) et produit des batches nocturnes (`culture-engine.batch`, `culture-engine.embedding`) qui alimentent recommandations et classements. Les plans détaillés existent dans `docs/` (`EXPLORE_CULTURE_COMMUNITY_ALGORITHM.md`, `FEED_RANKING_ALGORITHM.md`, `FOLLOWS_ALGORITHM.md`) — ce sont des **spécifications internes** : le code fait foi pour le comportement effectif, et aucun détail de pondération n'est promis aux utilisateurs.

## Garde-fous

- Un membre n'apparaît dans la découverte que si son réglage de découverte l'autorise et si l'âge est atteint ; les profils bloqués ou masqués sont exclus.
- Les critères de filtrage Love sont bornés (âge 18–100 côté API) et ne peuvent pas élargir l'audience au-delà des consentements.

## Exemple concret

Un nouvel utilisateur déclare le français et le wolof, le Sénégal, et l'intention « rencontrer des gens ». L'Exploration lui propose des Tribus correspondantes ; la recherche « tam-tam » trouve publications et événements ; les suggestions de personnes excluent les profils ayant réglé leur découverte à « personne » ou ne répondant pas au seuil d'âge général.

## Limites

- La fraîcheur de l'index dépend de la file `search.index` (asynchrone) : un contenu récent peut apparaître avec un court délai.
- Les classements ne sont ni expliqués individuellement aux utilisateurs ni garantis : ce sont des propositions, pas des engagements.
- L'activation des embeddings externes pour ces calculs reste **partiellement confirmée** (configuration par environnement ; fournisseur local par défaut pour la mémoire relationnelle — voir `10-AI-FEATURES.md`).
