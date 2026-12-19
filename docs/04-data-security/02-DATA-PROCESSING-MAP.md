# Carte des traitements

## Objectif

Relier chaque finalité aux données traitées, aux destinataires et aux durées — la matrice que la Privacy Policy exprime en langage utilisateur.

## Matrice (CONFIRMÉ sauf mention contraire)

| Finalité | Données | Destinataires | Durée / fin de vie |
|---|---|---|---|
| Fournir le compte et les profils | Compte, culturel, préférences | Utilisateur lui-même ; autres membres selon visibilités | Vie du compte ; export/suppression à la demande |
| Fil, Tribus, contenus | Publications, commentaires, médias, événements, sondages | Membres autorisés par les réglages et les règles de tribu | Vie du compte ; suppression par l'auteur, modération ou compte |
| Messagerie temps réel | Messages, réactions, accusés, présence | Participants uniquement | Vie des comptes ; messages temporels à expiration |
| Love | Profil Love, likes, propositions, matchs, conversations dédiées | Personnes éligibles et consentantes (18+, réglages) | Vie du compte |
| Localisation (opt-in) | Positions (précision réglable), réglages de partage, liens révocables | Audience choisie ; jamais le public sans réglage | Périmée 5 min sans signal ; expiration réglable |
| Personnalisation/recommandations | Profil culturel déclaré, interactions, scores culturels | Système interne (suggestions) | Vie du compte ; suppression avec le compte |
| Mémoire relationnelle + embeddings | Messages analysés, phases, thèmes, vecteurs | Participants de la conversation ; fournisseur externe **uniquement si configuré** | Liée aux conversations et au compte (nettoyage avec les médias à la suppression) |
| Sécurité et modération | Signalements, blocages, journaux d'erreurs, contrôles anti-spam | Modérateurs (tribu puis plateforme), administrateurs | Références de modération conservées anonymisées après suppression du compte émetteur |
| Emails transactionnels | Adresses email, contenus de codes/notifications | Brevo (si activé) | Codes OTP : 5 minutes |
| Observabilité | Événements d'erreur techniques | Sentry (si activé) | Selon configuration (**à confirmer**) |

## Bases légales

**NON VÉRIFIÉES** dans le dépôt : la Privacy Policy (§7) conserve le marqueur. Décision V-02 du registre des validations — c'est le principal manque juridique du dossier, devant être tranché par un conseil avant publication.

## Flux critiques à surveiller

1. **Export** : assemblage plafonné (10 000/liste), secrets retirés — voir `07-DATA-EXPORT-AND-DELETION.md`.
2. **Suppression** : transaction BD + purges secondaires « au mieux » + fichiers en file asynchrone — aucun engagement d'instantanéité.
3. **Embeddings externes** : le seul flux où du contenu privé peut quitter l'infrastructure propre, et uniquement sur configuration explicite — d'où l'importance de la décision V-04.
