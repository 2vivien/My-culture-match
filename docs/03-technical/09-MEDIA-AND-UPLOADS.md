# Médias et téléversements

## Objectif

Décrire le cycle de vie des fichiers utilisateurs : téléversement, stockage, traitement, diffusion et suppression.

## Téléversement (CONFIRMÉ)

- Le navigateur demande une **URL présignée** (`presignedPutObject`, `uploads/uploads.service.ts:105`) puis téléverse **directement** vers MinIO (S3) — les fichiers ne transitent pas par le serveur applicatif, et la clé d'accès n'est jamais exposée au client.
- Formats acceptés : images, vidéos et fichiers audio (selon les validations du service d'upload) — les usages se distinguent par contexte (post, avatar, message, story, capsule) : ne jamais conclure que l'audio « n'est jamais stocké ».
- Après téléversement, une file `media.process` traite les médias (dérivés, métadonnées) de façon asynchrone.

## Stockage et diffusion

- Les objets vivent dans le bucket MinIO configuré ; les références (URLs/clés) sont en base PostgreSQL, recensées par type de contenu.
- La diffusion passe par les bases d'URLs publiques configurées (`MEDIA_PUBLIC_URL`) selon les réglages de visibilité des contenus.
- Une file de modération média (`media_moderation`) stocke les médias soumis à examen.

## Suppression des médias

À la suppression du compte, les clés sont recensées depuis toutes les tables référencées (utilisateurs, tribus, posts, stories, messages, modération média, messages temporels, capsules relationnelles), puis supprimées par la file de nettoyage (réessais exponentiels, repli direct) — **asynchrone** : la disparition des fichiers peut prendre du temps après l'effacement en base. Les médias de modération sont retirés avec leurs lignes.

## Limites et vigilance

- Les durées de conservation des fichiers orphelins ou des dérivés (vignettes) ne sont pas établies publiquement — marqueur Privacy §9.
- Les scans de contenu (file `moderation.scan`) ne valent pas garantie d'absence de contenu illicite : la couverture exacte reste partielle (V-13/V-18).
- Les formats acceptés et leurs tailles limites relèvent de la configuration du service d'upload ; toute promesse publique doit être revérifiée avant publication.
