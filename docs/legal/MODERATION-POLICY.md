# Politique de modération — PROJET À VALIDER

> **Statut : proposition interne non approuvée.** Ce document prépare une politique de modération ; il n'a aucune valeur publique ni contractuelle tant qu'il n'est pas validé par les responsables et traduit dans les Règles de la communauté (`/regles`) et les CGU.

## Objectif

Fixer les principes de modération de la plateforme : qui modère, sur quoi, avec quelles décisions, et comment les contestations sont traitées — distincts des mécanismes techniques déjà codés.

## Inventaire des capacités codées (CONFIRMÉ)

- Signalements : utilisateur, publication, commentaire, message (plateforme) ; tribu et publication de tribu (premier niveau modérateurs de tribu).
- Actions techniques : blocage/masquage par les membres ; actions admin sur signalements (liste, action, ban/unban codés) ; historique des actions de modération ; appels codés (`createAppeal`).
- Filtres automatiques : anti-spam des messages sortants, limitation de débit ; file `moderation.scan` (+DLQ) pour certains contenus — **périmètre du worker à confirmer** (V-13/V-18).
- Gouvernance de tribu : owner/modérateurs, sanctions hiérarchisées, signalements visibles en interne.

## Principes proposés (À VALIDER)

1. **Proportionnalité** : graduations selon gravité et répétition (rappel → limitation → suspension → suppression), exceptions pour danger immédiat (mineurs, violence, fraude grave).
2. **Traçabilité** : chaque action consignée (historique de modération), motif communiqué au membre concerné.
3. **Premier niveau local** : les communautés (Tribus) traitent leurs signalements ; la plateforme reprend la main sur les cas graves, transverses ou contestés.
4. **Recours effectif** : canal, pièces et délais à définir (V-11) ; un recours de bonne foi ne doit jamais aggraver la situation.
5. **Transparence mesurée** : publication périodique de volumes (signalements reçus, actions prises) — **uniquement si l'équipe s'y engage avec des chiffres tenables** ; à défaut, ne rien promettre.

## Points ouverts avant adoption

Échelle des sanctions et seuils (V-10) ; délais de traitement et retour au signaleur (V-12) ; existence/périmètre d'une modération automatisée à déclarer (V-13) ; charte et supervision des modérateurs de tribu (V-14) ; politique désinformation (V-15).

## Compatibilité

Ce projet doit rester compatible avec les Règles de la communauté (`/regles` §9–§11) et les CGU (§8) : en l'état, ces documents décrivent les **possibilités** de moderation sans promettre d'échelle ni de délais — la politique, une fois validée, permettra de remplacer les marqueurs correspondants.
