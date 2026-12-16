# IA et données personnelles

## Objectif

Décrire honnêtement les traitements automatisés qui touchent aux données personnelles : mémoire relationnelle, embeddings, recommandations — et leurs limites démontrées.

## Mémoire relationnelle (CONFIRMÉ)

- **Entrées** : messages d'une conversation (échantillon borné récent, `MEMORY_BOUNDS`), participants vérifiés (`NOT_A_PARTICIPANT` sinon).
- **Sorties stockées en base** : phases (découpage temporel par pauses), scores d'activité et de tonalité (positif/tension par lexique), termes caractéristiques (TF-IDF maison), vecteurs, confiance heuristique, `algorithm_version` (`relationship-memory.v2.ts:48-80`).
- **Déclenchement** : actualisation à l'activité de messagerie ; affichage réservé aux participants.
- **Bases légales** : **à confirmer** (V-02) — le traitement porte sur des communications privées, ce qui exige une justification explicite avant publication.

## Embeddings : le point de vigilance majeur

| Mode | Comportement | Statut |
|---|---|---|
| **Local (défaut)** | Vecteur de hachage en 96 dimensions (`hash-96`) calculé dans notre infrastructure ; aucun contenu ne sort | CONFIRMÉ (code) |
| **Externe (optionnel)** | Si `RELATIONSHIP_EMBEDDING_API_KEY` + modèle sont définis, le texte nécessaire est envoyé à l'API configurée (défaut de code : `api.openai.com`) | CONFIRMÉ (code) / NON VÉRIFIÉ (activation prod) |

Conséquence documentaire : la Privacy Policy (§6) présente le fournisseur externe comme **conditionnel** et le marque à confirmer. Affirmer l'un ou l'autre en production sans vérifier la configuration serait une erreur symétrique.

## Recommandations et personnalisation

Le moteur culturel calcule des affinités (batch nocturne, embeddings de profils/publications) pour suggestions et classements. Les plans internes détaillent des algorithmes qui doivent être re-vérifiés dans le code avant toute quantification publique. Aucune décision exclusivement automatisée produisant des effets juridiques sur l'utilisateur (interdiction de compte, etc.) n'a été établie : les sanctions restent des **actions humaines** (modérateurs/admin), les contrôles automatiques (anti-spam, file de scan) étant des filtres — dont la couverture exacte reste partielle (V-13).

## Droits applicables aux données IA

Les données de mémoire relationnelle sont des données personnelles : elles entrent dans le périmètre de l'export (conversations IA incluses) et de la suppression (recensement des capsules dans le nettoyage). Les scores heuristiques ne constituent pas des vérités sur les personnes et ne doivent jamais être présentés comme tels aux utilisateurs comme aux partenaires.
