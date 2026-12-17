## 1. Responsable du traitement

MyCultureMatch est un réseau social interculturel (traditions, tribus, connexions, messagerie et matching amoureux).

## 2. Catégories de données collectées

- **Compte et profil** : adresse email, nom, pseudonyme, avatar, date de naissance, genre, situation renseignée lors de l'inscription.
- **Informations culturelles** : origines culturelles déclarées (« racines »), pays de résidence, langues, intention déclarée.
- **Contenus publiés** : publications, commentaires, réactions, sondages, événements, stories, photos et médias téléversés, tribus créées ou rejointes.
- **Messagerie** : conversations et messages (conservés dans nos systèmes et transmis en temps réel aux participants), réactions, épingles et accusés de lecture. Nous ne présentons pas notre messagerie comme un service de communications chiffrées de bout en bout.
- **Agents IA et recommandations** : conversations échangées avec nos agents IA et signaux associés, actions effectuées dans Love, ainsi que les snapshots et retours liés à nos systèmes de recommandation.
- **Relations sociales** : abonnements (suivis et demandes), blocages, masquements et signalements.
- **Préférences** : réglages de visibilité et de consentement, préférences applicables à Love, date d'acceptation des conditions lors de l'inscription.
- **Données techniques** : session de connexion, codes de vérification temporaires, présence en ligne (clé technique renouvelée pendant l'activité, expirant après 2 minutes sans activité), journaux d'erreurs nécessaires au fonctionnement et à la sécurité du service.

## 3. Âges et protection des mineurs

L'accès général à MyCultureMatch est réservé aux personnes âgées d'**au moins 16 ans** : l'âge est calculé à partir de la date de naissance déclarée et contrôlé lors de l'inscription et de l'onboarding. La fonctionnalité **Love est réservée aux personnes de 18 ans et plus**, avec un contrôle effectué côté serveur à chaque usage (éligibilité des profils, propositions et conversations Love).

## 4. Données de localisation

La localisation n'est collectée que si vous activez volontairement le partage de position dans la carte. Vous choisissez alors la précision (y compris une précision réduite), l'audience et la durée ; un mode « fantôme » permet de masquer votre présence. Une position partagée est considérée comme périmée après 5 minutes sans nouveau signal.

Ces mécanismes réduisent l'exposition de votre position, mais ne constituent ni une anonymisation absolue ni une garantie de protection totale : une position approximative peut rester identifiable dans un contexte donné.

## 5. Données liées à la fonctionnalité Love

Si vous activez Love, nous traitons notamment : votre profil Love et vos préférences (y compris les tranches d'âge recherchées), les likes ou propositions émis et reçus, les matchs mutuels et les conversations dédiées qui en résultent. Love exige votre activation explicite et celle de l'autre personne ; un match Love ne crée jamais de relation de suivi, et réciproquement.

## 6. Données utilisées par les fonctionnalités d'intelligence artificielle et de personnalisation

Certains traitements automatisés utilisent les données de votre compte pour faire fonctionner le service et le personnaliser :

- **Suggestions et recommandations** : communautés, personnes et contenus suggérés à partir notamment des informations culturelles et des préférences que vous avez fournies.
- **Mémoire relationnelle** : pour les conversations existantes, le service analyse les messages échangés afin de produire des éléments de mémoire relationnelle (phases d'une relation, thèmes abordés, scores d'activité et représentations mathématiques des contenus, dites « vecteurs »). Ces analyses ne sont produites que pour les conversations concernées et les participants autorisés.
- **Représentations vectorielles (« embeddings »)** : par défaut, ces calculs sont réalisés localement par notre propre système. Un fournisseur externe d'embeddings peut être configuré ; dans ce cas, le contenu nécessaires au calcul serait transmis à ce fournisseur.

Nous ne vendons pas vos données personnelles et ne les utilisons pas pour vous vendre des produits ou services tiers.

## 7. Finalités des traitements

- **Fournir le service** : compte, profils, fils de publications, tribus, messagerie temps réel, carte de proximité si activée, matching Love si vous l'activez.
- **Personnaliser** : suggestions de communautés, de personnes et de contenus à partir des informations que vous avez fournies.
- **Sécurité et intégrité** : anti-spam des messages, limitation de débit, modération des contenus, blocage et signalement, prévention des abus.
- **Fonctionnement technique** : envoi des emails de connexion et de notification, journalisation des erreurs nécessaires à la correction des défauts.

## 8. Destinataires et prestataires

Vos informations visibles le sont selon vos réglages de visibilité et ne sont accessibles aux autres membres que dans les limites que vous définissez.

- **Autres utilisateurs** : uniquement les informations que vos réglages rendent visibles (profil, publications, pays, situation, photos, position si activée), dans les limites de chaque réglage.
- **Hébergement et infrastructure technique** : les bases de données, le cache, la recherche et le stockage des médias sont opérés dans l'environnement technique de MyCultureMatch.
- **Brevo** : envoi des emails transactionnels (codes de connexion, notifications) via une intégration à l'API Brevo.
- **Sentry** : surveillance des erreurs techniques du serveur.
- **Google / Apple** : connexion « Continuer avec Google » / « Continuer avec Apple » si vous choisissez ces modes de connexion ; polices de caractères pour Google.
- **OpenFreeMap** : tuiles de la carte affichée dans l'application.
- **DiceBear** : génération d'avatars par défaut à partir d'une graine affichée publiquement.
- **Fournisseur d'embeddings externe** : uniquement si le traitement décrit au §6 est configuré pour l'utiliser.

## 9. Durées de conservation

- **Session de connexion** : 7 jours. **Codes de vérification par email** : 5 minutes.
- **Présence en ligne** : 2 minutes sans activité. **Position partagée** : périmée après 5 minutes sans signal.
- **Contenus, messages et médias** : conservés tant que votre compte existe, puis supprimés avec lui (voir §12 : le nettoyage des fichiers est différé et les références de modération sont conservées de façon anonymisée).
- **Références de modération** : après la suppression de votre compte, les références de modération associées peuvent être conservées sous une forme détachée de votre identité, pour la sécurité de la communauté.

## 10. Sécurité

Les mécanismes suivants sont mis en œuvre côté serveur, vos réglages ne sont pas de simples affichages :

- vos réglages de visibilité et de consentement sont appliqués par le serveur (découverte, demandes de suivi, likes Love, initiation de conversation, champs publics) et le blocage prime toujours ;
- les téléversements de médias passent par des adresses temporaires signées ;
- les sessions peuvent être révoquées (notamment lors de la suppression du compte), et les secrets sont retirés des exports de données ;
- des limitations de débit et des contrôles anti-spam s'appliquent aux messages sortants.

## 11. Vos droits

Vous disposez, dans les conditions prévues par la législation applicable :

- **d'accès et de portabilité** : exportez vos données depuis Paramètres → Compte → Données (voir §12 pour le contenu et les limites de l'export) ;
- **de rectification** : modifiez votre profil et vos paramètres à tout moment ;
- **d'effacement** : supprimez votre compte depuis Paramètres → Compte → Données (voir §12) ;
- **d'opposition, de limitation et de retrait du consentement** : via vos réglages de visibilité et de consentement (Paramètres → Confidentialité), appliqués aux interactions futures ;
- **de réclamation** auprès de l'autorité de contrôle compétente selon votre pays de résidence.

## 12. Export de vos données et suppression du compte

### Exporter vos données

L'export, au format JSON, comprend notamment : votre profil et vos paramètres, vos consentements et réglages de localisation, vos publications et commentaires, les messages que **vous avez envoyés**, vos relations et abonnements, vos données Love (profil, matchs), vos blocages, vos notifications, vos stories, vos tribus, vos conversations et signaux liés à nos agents IA, vos actions effectuées dans Love, ainsi que les snapshots et retours liés aux recommandations et les données issues de la mémoire relationnelle lorsque vous en disposez.

**Limites techniques de l'export** : certaines listes sont plafonnées (10 000 éléments par liste ; un signalement de troncature est inclus lorsque les éléments de snapshots de recommandations atteignent leur plafond) ; les secrets et empreintes internes sont retirés ; seuls les messages que vous avez écrits figurent dans l'export. L'export n'est donc pas nécessairement exhaustif pour les comptes très actifs.

### Supprimer votre compte

La suppression est définitive et demande une confirmation par code envoyé sur votre email, ainsi que la saisie de la phrase de confirmation demandée. Elle entraîne :

- la **révocation immédiate de vos sessions** ;
- l'**effacement en base de données** de votre profil, de vos contenus, de vos relations et de vos réglages, à l'exception des références de modération conservées sans lien nominatif (§9) ;
- la **purge de l'index de recherche et des clés temporaires** associées (effectuée au mieux : un incident sur ces systèmes secondaires ne bloque pas l'effacement principal) ;
- la **suppression de vos fichiers médias** (images, vidéos, fichiers audio téléversés) par un traitement asynchron, avec nouvelles tentatives en cas d'échec : **la suppression de tous les fichiers n'est donc pas instantanée** et peut prendre un certain délai ;
- le **transfert des tribus dont vous êtes l'administrateur** au modérateur ou membre le plus ancien ; à défaut de successeur, les publications de la tribu sont masquées plutôt que rendues publiques.

## 13. Modifications de cette politique

La version et la date de mise à jour sont indiquées en tête de ce document.
