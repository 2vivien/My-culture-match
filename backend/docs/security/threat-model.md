# Sécurité — Modèle de menace

## Principales menaces et mitigations

| Menace | Vecteur | Mitigation |
|---|---|---|
| **Énumération d'emails** | `send-otp` | Réponse identique email existant/absent |
| **Brute force OTP** | `verify-otp` | 3 tentatives max + lock 30 min + rate limit |
| **Sessions volées** | cookies/JWT | httpOnly + Secure + SameSite=Strict, TTL 7j, révocation au logout |
| **idToken OAuth falsifié** | `/google`, `/apple` | Vérification de signature obligatoire |
| **Injection SQL** | requêtes | ORM Drizzle paramétré (jamais de concaténation SQL) |
| **XSS** | contenu utilisateur | Sortie échappée côté front ; contenu stocké brut |
| **Upload malveillant** | `/uploads` | Whitelist MIME + taille max + sanitization nom + scan (optionnel) |
| **URL malveillante** | `POST /api/posts` type Link | Validation URL (pas de `file://`, pas de localhost) |
| **Contenu toxique/illégal** | posts/comments/stories | Auto-modération (`moderation.scan`) + signalements + ban |
| **Usurpation de messages** | WS/REST messages | Vérification de participation à la conversation (403) |
| **DDoS / bruit** | réseau | Rate limit + Arcjet + WAF Cloudflare en prod |
| **Secret leak** | logs | Pino `redact` ; `.env` jamais commité ; secrets manager en prod |
| **Abus de comptes** | onboarding | Age ≥ 18 serveur, username unique, max 5 tribus créées |

## Localisation (People Nearby, stories sur la carte)

- **Actifs protégés** : coordonnées exactes, présence en temps réel, appartenance à une audience restreinte.
- **Adversaire** : utilisateur authentifié qui multiplie les requêtes ou crée plusieurs comptes pour trilatérer, suivre un marqueur dans le temps ou détecter une présence.
- **`GET /location/nearby`** : aucune origine n'est acceptée en query ; l'origine est la position stockée du lecteur, qui doit avoir activé le partage. La distance renvoyée est calculée depuis la position publique obfusquée et regroupée en paliers grossiers (1 km sous 10 km, 5 km au-dessus). Limite : 60 requêtes/min/utilisateur.
- **`POST /location/heartbeat`** : limite 120 requêtes/min/utilisateur ; les coordonnées reçues ne sont jamais renvoyées à un autre utilisateur. Un heartbeat refusé (429, fantôme, partage coupé) ne rafraîchit pas `locationUpdatedAt`.
- **Fraîcheur d'exposition** : `POSITION_FRESHNESS_MS` (5 min) et le helper pur `isPositionFresh` sont l'unique seuil, appliqué par `evaluateNearbyCandidate`, `computeReach` (cible et spectateurs), les notifications (émetteur et destinataire) et l'émission realtime. Une position périmée est seulement **masquée** : `locationSharingEnabled`, les réglages et les coordonnées restent en base ; le prochain heartbeat valide restaure la visibilité. Horodatage absent, invalide ou trop futur (> 60 s) → refus (fail-closed). Ce seuil est distinct du badge « actif » (120 s) affiché sur la carte.
- **`location:nearby:update`** : émis uniquement après `evaluateNearbyCandidate` pour chaque destinataire. Blocage dans un sens ou dans l'autre, visibilité `nobody`, audience `selected`/`except`, fantôme, expiration et fraîcheur sont vérifiés avant l'envoi. Le chemin sans heartbeat (`notifyLocationChange`) relit l'horodatage stocké ; le heartbeat l'écrit puis l'utilise, donc il est frais par construction.
- **Notifications « près de toi »** : décision calculée sur la position publique de l'émetteur, jamais sur ses coordonnées exactes ; la position stockée de l'émetteur ET celle du destinataire doivent être fraîches ; opt-in, plafonnées par paire et par jour.
- **Floutage** : grille de cellules + décalage HMAC dérivé de `LOCATION_JITTER_SECRET` (ou `BETTER_AUTH_SECRET` en repli). La fenêtre de 15 minutes fait partie de la clé : le marqueur reste stable dans la fenêtre (recoupement inutile) et change à la suivante (impossible de suivre un utilisateur sur plusieurs fenêtres).
- **Résidu assumé** : la position publiée révèle une cellule d'environ 1,1 km (`approximate`) ou 5,5 km (`area`) ; c'est le niveau de précision accepté par le produit, pas une preuve d'emplacement exact.

## Filtrage global (blocage)

- Table `blocks` : si A bloque B, B disparaît de **tous** les canaux (feed, recherche, suggestions, love, messages).
- Vérifié dans les services avant toute réponse contenant un profil.

## Données sensibles

- Emails : non exposés dans les profils publics (`GET /api/users/:id` filtre).
- Tokens/sessions : jamais dans les logs, jamais dans les réponses (sauf token de session à l'auth).
- 2FA : secret TOTP stocké chiffré côté serveur, jamais renvoyé après génération (sauf QR initial).

## Modération humaine

- `reports` → file de modération → actions `warn|suspend|ban|dismiss` (RBAC admin).
- Toute action admin est **auditée** (`audit_logs` : qui, quoi, quand, pourquoi).

## Conformité

- App 18+ : `acceptedTermsAt` + vérification d'âge serveur.
- Données personnelles : suppression de compte à prévoir (soft delete → purge), RGPD.
