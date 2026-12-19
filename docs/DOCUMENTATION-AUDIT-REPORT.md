# Rapport d'audit de la documentation de référence

## Objectif

Expliquer ce qui a été examiné pour construire la documentation de référence, ce qui a été découvert, les limites de l'audit et les zones d'incertitude restantes.

## Ce qui a été examiné

- **Code backend** : inventaire des 36 modules, point d'entrée et files BullMQ (`index.ts`), services critiques relus en profondeur lors des missions antérieures (comptes/export/suppression, consentement, safety, tribus, mémoire relationnelle, uploads, emails, modération, localisation).
- **Code frontend** : routeur et stores, pages, services API, onboarding (seuils d'âge), système documentaire public.
- **Configuration et infrastructure** : `docker-compose` (racine + CI), workflows GitHub Actions, `env.ts`/`env.ci`, builds.
- **Documentation interne** : corpus plat de `docs/` (stratégie, algorithmes, audits, gouvernance) et notes `docs/legal-research/` ; documents publics juridiques (`/conditions`, `/confidentialite`, `/regles` et sections annexes).
- **État Git** : branche, HEAD, modifications non commitées — préservées intégralement (aucune écriture applicative dans cette mission).

## Ce qui a été découvert

1. **Produit plus structuré que sa documentation historique ne le suggère** : la séparation Follow/Love, la matrice de consentement server-side, la gouvernance des Tribus et les droits (export/suppression) sont réellement codés et testés.
2. **Dette localisée et honnête** : 10 erreurs TypeScript préexistantes ; migrations manuscrites au-delà des snapshots Drizzle ; un test de consentement colocalisé hors périmètre Vitest.
3. **Asynchronie massive** : fanout, indexation, médias, emails, modération, batch culturel et nettoyage de suppression passent par des files — perceptible par les utilisateurs (délais), jamais promis comme instantané dans les documents publics.
4. **IA bornée** : mémoire relationnelle réelle mais limitée par conception (bornes, participants uniquement) ; embeddings locaux par défaut, externes seulement si configurés.
5. **Exploitation en construction** : CI sérieuse et outillée ; support, astreinte, sauvegardes éprouvées et procédures d'incident non formalisées.

## Documents produits

Dossiers 00–07 (61 fiches) + 4 livrables maîtres, listés dans `MASTER-DOCUMENTATION-INDEX.md`. Aucun document existant déplacé, supprimé ou réécrit ; les documents juridiques publics sont référencés (statut : brouillons avancés avec marqueurs).

## Incohérences rencontrées

- **Âges** : documents techniques internes mentionnant 18 ans pour tout le service vs code 16 (général) / 18 (Love) — résolu côté documents publics par la formulation du code + marqueur ; les docs internes restent à aligner.
- **Export** : « indicateurs de troncature » annoncés dans la commande P4, non observés dans le code lu — la politique décrit le plafond sans les promettre.
- **Modération automatisée** : file `moderation.scan` réelle, couverture du worker non entièrement relue — traitée comme partielle partout.
- **Anciennes notes d'architecture** (ex. mentions Better Auth) contredites par le code (auth maison) — le code fait foi et la synthèse le dit.

## Limites de l'audit

- Audit **statique** du dépôt : aucune exploitation en production observée (pas d'accès aux environnements, configurations réelles ou journaux de production) ; l'activation des prestataires reste donc partiellement confirmée par défaut.
- Le worker de modération, les pondérations exactes des algorithmes (plans internes non re-vérifiés ligne à ligne) et les sauvegardes n'ont pas été éprouvés.
- Les documents historiques du dépôt contiennent des intentions (monétisation, voix/vidéo) traitées comme PRÉVU, jamais comme livrées.

## Zones d'incertitude résiduelles

Celles du registre des validations (V-01…V-20) : identité/bases légales/âges/transferts/conservation côté juridique ; sanctions/recours/délais côté gouvernance ; activations prestataires et sauvegardes côté exploitation. Elles sont converties en décisions actionnables dans `DECISIONS-AND-ACTIONS.md`.
