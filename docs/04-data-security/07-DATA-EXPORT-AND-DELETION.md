# Export et suppression des données

## Objectif

Décrire précisément — avec leurs limites — les deux droits les plus sensibles : récupérer ses données et quitter la plateforme.

## Export (CONFIRMÉ, `GET /api/users/me/export`)

**Contenu** (format `mcm-export/1`, JSON) : profil, paramètres, consentements, réglages de localisation, publications, commentaires, **messages envoyés uniquement**, relations (suivis dans les deux sens), matchs et profil Love, blocages, notifications, stories, Tribus (adhésion), conversations IA et mémoire relationnelle associées le cas échéant. Les secrets et empreintes internes sont retirés avant sérialisation (`account.export.ts`).

**Limites techniques (à dire, pas à cacher)** :

- plafond de **10 000 éléments par liste** (`ROW_LIMIT`, `account.service.ts:17`) : au-delà, l'export est tronqué **sans indicateur observé** dans le code lu en P4 — la Privacy Policy le signale comme limite, sans promettre d'exhaustivité ;
- seuls les messages **envoyés** par la personne sont inclus (pas ceux reçus) ;
- l'export est une photo à l'instant T des catégories listées, pas une archive certifiée.

Accès : Paramètres → Compte → Données, utilisateur connecté.

## Suppression de compte (CONFIRMÉ, `deleteAccount`)

Séquence vérifiée dans `account.service.ts:154-180` :

1. Recensement préalable des médias (toutes tables référencées, y compris temporels, capsules, modération média).
2. **Révocation immédiate des sessions**.
3. Transaction d'effacement : cascades sur profil/contenus/relations/réglages ; transfert des Tribus owned (modérateur le plus ancien, sinon membre le plus ancien ; à défaut, posts de la tribu masqués) ; détachement des références de modération (« conservées sans lien nominatif ») ; suppression des lignes de modération média de l'utilisateur.
4. Purges secondaires « au mieux » : index Meilisearch et clés Redis de l'utilisateur — un échec est journalisé, ne bloque pas l'effacement principal.
5. Nettoyage des fichiers MinIO en **file asynchrone** (BullMQ, backoff exponentiel, file de mises en échec différée pour le nettoyage) avec repli direct si la file est indisponible.

**Confirmation** par code envoyé sur l'email de l'utilisateur, depuis Paramètres → Compte → Données.

## Ce que la suppression ne garantit pas (encore)

- **Sauvegardes** : aucune purge documentée dans le flux lu — décision V-05/V-19 requise avant toute promesse de délai.
- **Instantanéité des fichiers** : le nettoyage est différé — les documents publics le disent (« peut prendre un certain délai », sans durée inventée).
- **Copies détenues par d'autres membres** (captures d'écran, contenus partagés avant blocage) : hors de portée technique de la plateforme.
