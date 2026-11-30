# Reddit — Inspiration pour la partie Communauté (Tribes)

> Recherche des fonctionnalités communautaires de Reddit (subreddits) pour inspirer le produit « Tribes » de My Culture Match. Sources officielles Reddit Help / Reddit Inc. / Developer Platform (sources tiers signalées le cas échéant). Aucun fichier code modifié — recherche documentaire.

---

## 1. Modèle de communauté : création, nommage, sujets, visibilité

- **Subreddit = objet de premier plan** à l'URL `reddit.com/r/<name>` ; le nom est l'URL et l'identité.
- **Contraintes de nom + permanence** : 3–21 caractères, unique globalement, **non modifiable après création (y compris casse)** ; pas d'espaces/tirets/points. → Décider tôt si Tribes autorise le renommage ; sinon ID permanent + redirections.
- **Éligibilité à la création** : compte suffisamment ancien (souvent cité : ≥30 jours) + karma positif minimum non public + email vérifié + bon standing. → Gating anti-spam essentiel ; garder le seuil karma secret.
- **Taxonomie de sujets à la création** : jusqu'à **3 sujets** choisis à la création pour aider Reddit à matcher la communauté avec les audiences ; re-classification possible ensuite.
- **Types de visibilité : public / restricted / private.**
  - **Public** : tout le monde voit, poste, commente.
  - **Restricted** : tout le monde voit et (par défaut) commente, mais seuls les utilisateurs approuvés postent ; option pour restreindre aussi les commentaires ; « accepter les demandes de publication » (bouton → modmail).
  - **Private** : seuls les utilisateurs approuvés/invités voient, postent, commentent ; « accepter les demandes d'adhésion ».
  - **Premium-only** (legacy) : old-Reddit uniquement, défini à la création.
  - Changement de type après création nécessite une demande admin — Tribes peut le rendre self-service ou modéré.
- **Label mature (18+)** : toggle par communauté qui age-gate la visibilité ; obligatoire si contenu principalement NSFW ; certaines fonctionnalités (vidéos, achievements) indisponibles aux communautés 18+/privées.
- **Opt-outs de découverte** : toggles séparés « apparaître dans les feeds Reddit » (r/all, r/popular, trending) et « apparaître dans les recommandations ».

---

## 2. Adhésion et gates d'accès

- **Rejoindre/s'abonner + compteurs de membres.** Adhésion en un clic et réversible ; afficher « membres » et « actifs maintenant ».
- **Liste d'utilisateurs approuvés.** Allowlist maintenue par les mods, gate de publication (et optionnellement de commentaire) dans les tribus restricted.
- **Exigences de publication par communauté.** Âge minimum du compte, karma minimum (communauté), flair requis avant de pouvoir poster.
- **Gates karma/CQS.** AutoModerator peut gater sur karma utilisateur, âge du compte et **Contributor Quality Score (CQS)** — score de confiance en 5 niveaux (Highest → Lowest) pour filtrer les contributeurs de faible qualité.
- **Invitation de mod nécessite permissions complètes.** Seul un mod avec « Everything/Full » peut inviter des mods ; acceptation via message de chat ; rôles **Alumni** et **Advisor**.

---

## 3. Contenu : types de posts, flairs, tags

- **Types de posts indépendamment activables** : Texte, Lien, Image, **Galerie**, Vidéo, **AMA**, **Sondage**, **Repost (ex-crosspost)**. Les mods peuvent utiliser des types désactivés pour les utilisateurs.
- **Contraintes par type** : vidéos bloquées dans les communautés privées/18+ ; images de commentaire plafonnées à 240px ; vidéos de commentaire 2s–3min ; galeries avec légendes/liens par image.
- **Contrôles titre/corps/lien** : longueur min–max du titre, mots requis/interdits, exigences **regex** sur titre/corps, listes de domaines autorisés avec plafonds de fréquence par domaine.
- **Médias dans les commentaires** : GIF Giphy, images uploadées, GIFs, vidéos — uniquement dans les communautés publiques, SFW, non quarantinées ; « qui peut créer des vidéos de commentaire » (mods / mods+approuvés / tout le monde).
- **Post flair.** Jusqu'à **350 templates** ; texte + emoji, couleur de fond/texte, **mod-only**, « autoriser les utilisateurs à éditer » (texte/emoji/les deux, plafond emoji) ; peut être **requis** ; cliquer un flair ouvre un listing filtré.
- **User flair.** Jusqu'à **350 templates** ; couleurs (non rendues sur mobile), emojis, mod-only, auto-attribution.
- **NSFW / Spoiler / Archive** : labels NSFW + spoiler par post ; réglage spoiler au niveau communauté ; archivage automatique optionnel après **18 mois** (désactive vote/commentaire).
- **Sondages** : **2–6 options**, ouverts **jusqu'à une semaine**, heure de fin choisie à la publication, **non éditables** après publication, résultats masqués jusqu'au vote/fermeture.
- **Reposts (crossposts)** : embarque le post original avec auteur, communauté et score d'origine ; autorisation/refus par communauté ; cible grisée si non autorisé.
- **Awards sur le contenu** : awards payants (achetés avec gold) et **awards gratuits** (déployés à tous en 2026) ; anonymat optionnel ; communautés peuvent refuser ; awards attachés aux posts/commentaires.

---

## 2. Discussion : threading, tris, mode contest

- **Arbres de commentaires imbriqués** avec collapse, « continuer ce fil », permaliens, actions par commentaire.
- **Tris de commentaires** : Best, New, Controversial, Old, **Q&A**, **Live** ; la communauté définit un tri par défaut et un tri *suggéré* ; l'utilisateur peut outrepasser.
- **Masquage des scores** : communautés peuvent masquer les scores de commentaire jusqu'à **24 h (1 440 min)** ; au niveau site, les nouveaux posts masquent les scores les premières heures pour réduire le vote de groupe.
- **Collapse automatique** des commentaires supprimés/retirés (réglage mod).
- **Mode contest (mod)** : ordre aléatoire des commentaires, scores masqués, nesting de réponses masqué pour un concours équitable ; par post.
- **Distinguish mod / sticky / highlight / posts d'annonce.** Commentaires mod avec badge « MOD » ; posts épinglés/mis en avant ; annonces.
- **Verrouiller les commentaires / le post**, et **crowd control** qui collapse le contenu des utilisateurs non fiables.

---

## 3. Vote et réputation

- **Upvote/downvote sur posts et commentaires**, un vote par utilisateur, toggle/undo ; score net affiché.
- **Obscurcissement des comptes (vote fuzzing).** Reddit obscurcit délibérément les comptes de votes exacts au début et fuzz les scores pour décourager la manipulation et le vote de groupe ; algorithme non publié.
- **Manipulation de votes interdite** (pas de sollicitation/brigading).
- **Karma.** Deux agrégats publics par utilisateur : **post karma** et **comment karma** ; gagnés par les votes, non dépensables. Les communautés peuvent gater dessus.
- **Cake day.** Anniversaire annuel du compte avec icône gâteau et UI célébratoire.
- **Trophies (legacy).** Trophées de profil pour jalons ; largement legacy et peu visibles aujourd'hui.
- **Community Achievements.** Badges débloqués pour jalons de contribution, avec leaderboard ; **sans valeur monétaire** ; indisponibles aux communautés mature/privées/restricted.
- **CQS** (voir §2) sert aussi de signal de réputation au niveau plateforme.

---

## 4. Stack de modération (le différenciateur clé)

- **Équipe de mods, classement, rôles.** Liste ordonnée de mods ; on ne peut éditer/retirer que les mods en dessous ; rôles **Alumni/Advisor** ; tout mod (même sans permission) peut voir le **mod log** et les **insights**.
- **Matrice de permissions** : **Everything/Full**, **Manage Users/Access** (approuver, bannir), **Config/Manage Settings** (apparence, règles, AutoMod, stylesheet, emojis), **Flair**, **Mail** (modmail), **Posts & Comments** (files, retraits, approbation, distinguish, NSFW/spoiler, mode contest, tri suggéré), **Wiki**.
- **Règles de communauté.** Liste ordonnée de règles affichée dans la sidebar/about et utilisée comme raisons de signalement ; modifiables par les mods Config.
- **Rules Hub (2026).** Créer/tester des règles, **prévisualiser le comportement sur du contenu échantillon**, et consulter les **audit logs** expliquant pourquoi une règle s'est déclenchée.
- **AutoModerator.** Moteur de règles YAML ; règles séparées par `---` ; conditions sur type de post/commentaire, auteur, karma, âge du compte, flair, domaine, regex titre/corps, nombre de reports, CQS ; actions : remove, filter, approve, report, spam, set flair, lock, comment, modmail ; **premier match / ordre important**.
- **Modqueue et files.** Onglets : **Needs Review, Reported, Removed, Edited, Unmoderated** ; plus file de spam ; approbation/retrait/signalement ignoré en masse ; raisons de report par item.
- **Signalements.** Signalements utilisateurs liés aux règles, raisons personnalisées, gestion des abus de signalement ; alimentent la file et les conditions AutoMod.
- **Modmail.** Boîte de réception partagée de la communauté ; répondre en tant que mods, archiver, mettre en sourdine, discussions internes ; durées de mute **3 / 7 / 28 jours / permanent** (besoin Mail + Manage Users).
- **Bans et mutes.** **Bans** au niveau communauté (permanents ou temporaires avec durée + raison + note mod + message optionnel) ; **mutes** silencient uniquement le modmail. Contournement de ban appliqué séparément.
- **Raisons de retrait.** Jusqu'à **50** raisons sauvegardées ; chacune peut inclure note mod, message utilisateur, flair optionnel ; pour expliquer les retraits de façon cohérente.
- **Mod log.** Toutes les actions mod **et admin** pendant **90 jours**, filtrables par période, mod, type d'action, username, URL du post ; transparence accrue en 2026.
- **Mod notes.** Notes/labels par utilisateur visibles au survol pour toute l'équipe mod.
- **Crowd Control.** Collapse/filtre le contenu des utilisateurs non fiables, nouveaux ou à faible karma.
- **Autres pouvoirs mod** : distinguish, sticky/highlight, NSFW/spoiler, mode contest, tri suggéré, posts programmés/récurrents, insights mod, restrictions des mods inactifs, adoption de communautés abandonnées via `r/redditrequest`.

---

## 5. Découverte et feeds

- **Home feed.** Abonnements + contenu recommandé, ranking personnalisé.
- **r/all.** Feed moins filtré des posts les plus populaires ; contenu sexuellement explicite filtré mais autre NSFW inclus ; utilisateurs peuvent filtrer des communautés ; communautés peuvent refuser d'y apparaître.
- **r/popular.** Feed « posts récents les plus populaires par upvotes nets » ; **défaut pour les utilisateurs déconnectés** ; personnalisé par localisation.
- **News feed et Latest.** Agrégation d'actualités ; « Latest » trie les communautés rejointes par New.
- **Trending + recherche.** Sujets/communautés tendance ; recherche avec tris (Relevance, Hot, Top, New, Comment Count).
- **Pipeline de recommandation (documenté).** Génération de candidats → filtre (spam/vu/bloqué) → ranking prédictif → re-ranking de diversité ; signaux : votes, historique de commentaires, type/âge/flair du post, activité utilisateur, âge du compte, localisation ; **les nouveaux comptes reçoivent des feeds dominés par les recommandations**.
- **Contrôles de feedback.** « Afficher moins de posts comme celui-ci », « pourquoi je vois ça » par item, désactivation des recommandations home, **muting de communauté**, **mode incognito**.
- **Explore Communities.** Page de découverte in-app des communautés ; recommandations selon activité, localisation et sujets tendance.

---

## 6. Personnalisation et identité de communauté

- **Bannière + icône/avatar.** Identité visuelle définie à la création (optionnel) et éditable ensuite.
- **Nom d'affichage ≠ nom de communauté.** Titre sous la bannière modifiable sans changer l'URL.
- **Description.** Jusqu'à **500 caractères**, pas de markdown, affichée dans la recherche/social/interstitiel privé ; seul texte visible pour les communautés privées.
- **Apparence / thèmes.** Couleurs de communauté, emojis (dont mod-only), stylesheet old-Reddit ; thème couleur mobile.
- **Widgets de sidebar.** Modules composables (règles, communautés liées, calendrier, bookmarks, etc.).
- **Wiki.** Pages persistantes structurées (règles, FAQ, guides, halls of fame, politiques mod) ; templates, info boxes, médias embarqués, auto-save, **historique de versions public avec attribution**, permissions de contributeurs ; nouveau système wiki migré depuis août 2025.
- **Community Guide / Rules Hub.** Livre de règles in-product et constructeur de règles.
- **Flair comme identité visuelle** (voir §3) et **badges d'achievements** (voir §5).
- **Community Points — DÉPRÉCIÉ.** Points blockchain (Moons/Bricks/Donuts) sunset annoncé **17/10/2023**. → Ne pas copier les points tokenisés.

---

## 7. Profils et identité personnelle

- **Personnalisation de profil** : avatar, nom d'affichage, bio/about, bannière, liens sociaux, flag profil NSFW, curation de profil.
- **Split karma** (post vs commentaire) et âge du compte — signaux publics utilisés par mods et utilisateurs.
- **Cake day** (annuel).
- **Posts/commentaires sauvegardés** avec plafond (~1 000), plus posts **masqués** et historique **upvotés/downvotés**.
- **Suivre des utilisateurs** et **custom feeds (multireddits)** pour la curation cross-communauté.
- **Trophies** — legacy, faible saillance.

---

## 8. Messagerie et notifications

- **Chat** : chats 1:1, **chats de groupe**, et **canaux de chat de subreddit** ; requêtes de chat pour les inconnus ; liens d'invitation.
- **Modmail** : boîte de réception partagée au niveau communauté (voir §4).
- **Notifications mod** : nouveaux posts, posts avec N upvotes, posts avec N commentaires, modmail, signalements (posts/commentaires/les deux + seuils), **jalons** (cake day de la communauté, jalons de membres), pourboires. **Limitées par type** ; pas envoyées pour les reports mod/AutoMod, son propre contenu, ni les posts >7 jours.
- **Notifications de posts tendance** (toggle utilisateur).

---

## 9. Sécurité, politique et age gating

- **Communautés quarantinées.** Interstitiel opt-in (« je comprends »), exclues des feeds/recherche/recommandations par défaut, pas de monétisation.
- **Age gating et vérification.** **13+** global (16 en Australie ; accord parental <16 au Brésil) ; **18+** requis pour les communautés NSFW/mature ; vérification via range d'âge app-store ou ID/selfie tiers (Persona), seuls l'âge/le statut stockés ; **paramètres protecteurs par défaut pour 13–18**.
- **Reddit Rules / Content Policy.** Règles plateforme (se souvenir de l'humain ; contenu authentique ; respecter les communautés ; pas de harcèlement ; pas de haine ; pas de sexualisation de mineurs ; pas de médias intimes non consentis ; ne pas casser le site ni contourner les bans) appliquées par les admins indépendamment des mods.
- **Contournement de ban et perturbation de communautés**, gestion des abus de signalement, labels NSFW/spoiler, blocage/mute, crowd control.
- **Restrictions de fonctionnalités par type de communauté** : pas de vidéos ni d'achievements dans les communautés privées/18+ ; pas de médias dans les commentaires dans les communautés quarantinées/non-SFW.

---

## 10. Monétisation

- **Reddit Premium (abonnement consommateur).** **5,99 $/mois ou 49,99 $/an** sur web ; **6,99 $/59,99 $** in-app. Avantages : **navigation sans pub**, mise en avant des nouveaux commentaires, limites supérieures (posts 80k caractères, vidéos 30 min, 60 slots avatar), **100 questions IA/jour**, analytics de compte, icônes d'app personnalisées, équipement avatar exclusif, accès **r/lounge**. Pas de coins depuis 2023.
- **Awards et Gold.** Awards achetés avec **Gold** (monnaie virtuelle) ; awards payants + **gratuits** (2026) ; option anonymat ; communautés peuvent refuser.
- **Coins — RETIRÉS le 12/09/2023.** Remplacés par Gold + **Contributor Program** (contributeurs éligibles peuvent convertir le gold gagné en cash).
- **Publicité.** Formats : **Free-form, Image, Video, Carousel, Conversation** ; ciblage par communauté, sujet, intérêt, localisation ; posts sponsorisés dans les feeds.
- **Reddit Pro** (analytics gratuits pour entreprises/créateurs, monitoring de marque, programmation) — adjacent à la monétisation.
- **Community Funds** — programme de grants pour projets communautaires ; **candidatures en pause**.
- **Community Points — sunset 2023** (voir §6).

---

## 11. Plateforme, API et extensibilité

- **Reddit Data API.** OAuth requis ; **User-Agent** descriptif unique ; **100 QPM par client OAuth**, moyenné sur une fenêtre de **10 minutes** (bursts autorisés) ; en-têtes de rate-limit `X-Ratelimit-Used/Remaining/Reset` ; limites chat **2 000 msgs/jour/destinataire**, **3 000/jour au total**, **300 salons de chat/jour** ; obligation de supprimer le contenu/les données utilisateur lorsqu'ils sont supprimés en amont (recommandé sous 48 h) ; gouverné par Developer Terms, Data API Terms et **Responsible Builder Policy** ; accès commercial/haut volume nécessite approbation.
- **Surfaces API principales** : info communauté, soumission, vote, commentaire, actions mod, modqueue, flair, wiki, modmail, reports.
- **Pas de webhooks first-party.** Data API pull-based ; intégrations event-driven via **Devvit** ou polling.
- **Devvit (plateforme officielle développeurs).** Apps TypeScript tournant sur l'infrastructure Reddit ; **triggers** (`onPostSubmit`, `onPostCreate`, `onPostUpdate`, `onPostReport`, `onPostDelete` et équivalents commentaires), **scheduler**, **Redis**, actions mod, posts personnalisés, jeux ; installables par communauté par les mods.

---

## 12. Liste « à ne pas copier » (déprécié)

| Fonctionnalité | Statut | Leçon pour Tribes |
|---|---|---|
| **Community Points** (Moons/Bricks/Donuts) | Sunset annoncé **17/10/2023** | Monnaie communautaire tokenisée = risque réglementaire + abus |
| **Reddit Coins** | Retirés **12/09/2023** | Monnaie virtuelle fermée complique les paiements ; modèle gold/earnings l'a remplacé |
| **Trophies** | Legacy, faible visibilité | Les achievements (§5) sont le remplaçant moderne, scopé à la communauté |
| **Community Funds** | Candidatures **en pause** | Les grants nécessitent des ops durables, pas du hype de lancement |
| **Pushshift / données en masse** | Arrêté/restreint | Ne pas construire sur des firehoses de données non officiels |

---

## 13. Implications design pour Tribes (synthèse)

1. **Slug vs nom d'affichage** : ID de communauté immuable + URL permanente, nom d'affichage mutable. La règle no-rename de Reddit évite le link rot mais cause du regret de nommage.
2. **Trois niveaux de visibilité + « restricted »** est le modèle d'accès le plus à forte valeur — permet des tribus marque/créateur sans confidentialité totale.
3. **Matrice RBAC ≈ permissions Reddit** : Everything, Users, Config, Flair, Mail, Posts & Comments, Wiki — plus hiérarchie ordonnée et « tout mod voit l'audit log ».
4. **Règles comme objets de premier plan** avec mapping raison de report, simulation à blanc (Rules Hub), et conditions → actions à la AutoMod ordonnées.
5. **Modqueue unifié** (Needs Review / Reported / Removed / Edited / Unmoderated) + filtres sauvegardés + raccourcis clavier.
6. **Séparer ban vs mute**, avec durées, raisons, notes mod et raisons de retrait pré-enregistrées (≤50).
7. **Audit log append-only 90 jours** filtrable par acteur/action/utilisateur/post.
8. **Score de qualité (type CQS)** comme input plateforme aux gates de tribu — bien mieux que le karma brut.
9. **Pipeline de découverte** avec génération de candidats → filtrage → ranking → diversité, plus feedback négatif, muting et incognito.
10. **Biais de recommandation pour les nouveaux comptes** au cold start, qui s'atténue à mesure que les abonnements croissent.
11. **Toggles de types de contenu + contraintes par type** dans un seul objet policy ; flair comme taxonomie *et* navigation.
12. **Webhooks + plateforme d'apps (triggers/scheduler/KV à la Devvit)** — la plus grande lacune de Reddit et le différenciateur le plus clair de Tribes.
13. **Monétisation** : abonnement sans pub + tribu membres uniquement + limites supérieures ; awards gratuits ; éviter les coins/tokens.
14. **Sécurité** : vérification d'âge pluggable, niveau quarantaine, politique plateforme séparée des règles communautaires, détection de contournement de ban.

---

## Sources principales

- Création et paramètres de communauté — [create](https://support.reddithelp.com/hc/en-us/articles/15484258409492-How-to-create-a-community) · [settings](https://support.reddithelp.com/hc/en-us/articles/15484546290068-Community-settings) · [pre-creation](https://support.reddithelp.com/hc/en-us/articles/15484184612116-Things-to-know-before-creating-a-community)
- Flair — [post](https://support.reddithelp.com/hc/en-us/articles/15484545678996-Post-Flair) · [user](https://support.reddithelp.com/hc/en-us/articles/15484503095060-User-Flair)
- Modération — [permissions](https://support.reddithelp.com/hc/en-us/articles/15484498369428-User-Management-moderators-and-permissions) · [mod log](https://support.reddithelp.com/hc/en-us/articles/15484543117460-Moderation-Log) · [queue](https://support.reddithelp.com/hc/en-us/articles/15484440494356) · [AutoMod](https://support.reddithelp.com/hc/en-us/articles/15484574206484-Automoderator) · [bans/mutes](https://support.reddithelp.com/hc/en-us/articles/15484464549524) · [removal reasons](https://support.reddithelp.com/hc/en-us/articles/360010094892) · [mod notes](https://support.reddithelp.com/hc/en-us/articles/15484640563860) · [CQS](https://support.reddithelp.com/hc/en-us/articles/19023371170196) · [crowd control](https://support.reddithelp.com/hc/en-us/articles/15484545006996)
- Découverte — [r/all vs r/popular](https://support.reddithelp.com/hc/en-us/articles/360043043552) · [recommendations](https://support.reddithelp.com/hc/en-us/articles/23511859482388)
- Identité — [profile](https://support.reddithelp.com/hc/en-us/articles/360043471231) · [karma](https://support.reddithelp.com/hc/en-us/articles/204511829) · [cake day](https://support.reddithelp.com/hc/en-us/articles/205242215) · [saved](https://support.reddithelp.com/hc/en-us/articles/205243605) · [achievements](https://support.reddithelp.com/hc/en-us/articles/25564722077588)
- Contenu — [polls](https://redditinc.com/news/introducing-reddit-polls-an-all-new-post-type) · [reposts](https://support.reddithelp.com/hc/en-us/articles/4835584113684) · [sorts](https://support.reddithelp.com/hc/en-us/articles/19695706914196)
- Sécurité — [quarantine](https://support.reddithelp.com/hc/en-us/articles/360043069012) · [age](https://support.reddithelp.com/hc/en-us/articles/360043066492) · [rules](https://redditinc.com/policies/reddit-rules)
- Monétisation — [Premium](https://support.reddithelp.com/hc/en-us/articles/360043034412-What-is-a-Reddit-Premium-subscription) · [awards](https://support.reddithelp.com/hc/en-us/articles/26465598697876) · [ads](https://business.reddit.com/learning-hub/articles/what-are-reddit-ads-formats-smbs) · [community funds](https://support.reddithelp.com/hc/en-us/articles/15484345935508)
- Plateforme — [Data API](https://support.reddithelp.com/hc/en-us/articles/16160319875092-Reddit-Data-API-Wiki) · [Devvit](https://developers.reddit.com/docs) · [triggers](https://developers.reddit.com/docs/capabilities/server/triggers)
- Changelog (fonctionnalités 2026) — [Aug 12, 2026](https://support.reddithelp.com/hc/en-us/articles/52393330268436-Changelog-August-12-2026)

---

**Mises en garde** : Reddit ne publie pas les seuils exacts de karma pour la création de communauté, les détails du vote fuzzing, ni la formule du CQS ; ces éléments sont décrits de façon comportementale. Les sources tiers (wikihow, replymer, Digital Trends) ont été utilisées uniquement pour corroborer le gate non divulgué de création (30 jours/karma positif) et les mécaniques de sondage, et sont signalées comme telles. Aucun fichier n'a été modifié — recherche uniquement.
