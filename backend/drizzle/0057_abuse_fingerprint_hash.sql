-- #380 : minimisation des données de l'anti-spam.
-- Les anciennes empreintes conservaient un extrait du texte du message en clair
-- (normalized.slice(0, 160)). Elles sont effacées (pas hachées : aucune copie
-- dérivée du contenu n'est conservée) ; les nouvelles empreintes sont des
-- SHA-256 hexadécimaux de 64 caractères, jamais du texte.
UPDATE abuse_events
SET content_fingerprint = NULL
WHERE content_fingerprint IS NOT NULL
  AND content_fingerprint !~ '^[0-9a-f]{64}$';
