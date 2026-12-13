-- #363 : la fenêtre Love bornée lit les candidats éligibles par ordre d'id (index PK)
-- à partir d'un point de départ déterministe ; l'index partiel couvre le prédicat
-- d'éligibilité pour que la lecture reste bornée indépendamment de la taille de users.
CREATE INDEX IF NOT EXISTS love_pool_idx ON users (id) WHERE profile_completed AND banned_at IS NULL;
