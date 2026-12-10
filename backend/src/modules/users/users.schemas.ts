import { z } from 'zod';
import { isValidPublicUrl } from '../../shared/utils/content';
import { situationDetailsSchema } from '../../shared/utils/situation';

/** Occupation professionnelle (domaine + titre). */
const occupationSchema = z
  .object({
    domain: z.string().trim().min(1, 'Domaine requis').max(50),
    title: z.string().trim().min(1, 'Titre requis').max(100),
  })
  .strict();

/** Liens sociaux : 5 maximum, URL publique ou identifiant de profil valide. */
export const socialLinksSchema = z
  .record(z.string().trim().min(1).max(200))
  .refine((links) => Object.keys(links).length <= 5, 'Cinq liens sociaux maximum')
  .refine(
    (links) => Object.values(links).every((value) =>
      isValidPublicUrl(value) || /^[A-Za-z0-9._-]{1,60}$/.test(value.replace(/^@/, ''))),
    'Lien social invalide',
  );

/**
 * PATCH /api/users/me — mise à jour champ par champ des détails du profil
 * (ProfileDetails). Tous les champs sont optionnels ; chaque champ présent
 * est validé individuellement.
 */
export const profilePatchSchema = z
  .object({
    name: z.string().trim().min(2, 'Nom : 2 caractères minimum').max(50).optional(),
    username: z.string().trim().min(3, 'Pseudo : 3 caractères minimum').max(30).regex(/^[a-zA-Z0-9._]+$/, 'Pseudo invalide').optional(),
    gender: z.string().trim().max(40).nullable().optional(),
    glow: z.enum(['orange', 'red', 'blue', 'turquoise', 'violet', 'amber', 'emerald', 'none']).optional(),
    seeking: z.string().trim().max(40).nullable().optional(),
    birthdate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
    /** `null` efface la liste ; un tableau vide est refusé. */
    languages: z.array(z.string().trim().min(1).max(60)).min(1).max(5).nullable().optional(),
    /** `null` efface les liens sociaux (la colonne reste un objet non nul). */
    socialLinks: socialLinksSchema.nullable().optional(),
    /** Photo de profil / bannière : URL publique (MinIO) produite par /api/uploads. */
    /** `null` retire la photo ; une URL est validée avant association. */
    avatar: z.string().trim().url('URL avatar invalide').max(2048).nullable().optional(),
    banner: z.string().trim().url('URL bannière invalide').max(2048).nullable().optional(),
    location: z.string().trim().max(100).nullable().optional(),
    /** Résidence déclarée/corrigée : ne jamais écrire dans les origines (`country`/`roots`). */
    residenceCountry: z.string().trim().max(80).nullable().optional(),
    residenceRegion: z.string().trim().max(80).nullable().optional(),
    residenceCity: z.string().trim().max(80).nullable().optional(),
    country: z.string().trim().max(80).nullable().optional(),
    region: z.string().trim().max(80).nullable().optional(),
    ethnicity: z.string().trim().max(80).nullable().optional(),
    village: z.string().trim().max(80).nullable().optional(),
    occupation: occupationSchema.nullable().optional(),
    values: z.array(z.string().trim().min(1).max(50)).max(12).nullable().optional(),
    preference: z.string().trim().max(100).nullable().optional(),
    diaspora: z.string().trim().max(100).nullable().optional(),
    familyQuiz: z.string().trim().max(100).nullable().optional(),
    situation: z.string().trim().max(100).nullable().optional(),
    situationDetails: situationDetailsSchema.nullable().optional(),
    criteria: z.array(z.string().trim().min(1).max(50)).max(13).nullable().optional(),
    /** `null` efface la bio ; une valeur non nulle reste soumise au minimum de 10 caractères. */
    bio: z
      .string()
      .trim()
      .min(10, 'La bio doit contenir au moins 10 caractères')
      .max(500, 'La bio ne peut pas dépasser 500 caractères')
      .nullable()
      .optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ à mettre à jour est requis',
  });

export type ProfilePatchInput = z.infer<typeof profilePatchSchema>;

/**
 * PATCH /api/users/me/location — partage de position (style Snap Map).
 * { latitude, longitude } active le partage ; { enabled: false } le désactive.
 */
export const locationUpdateSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    enabled: z.boolean().optional(),
    /** Requis pour activer le partage depuis l'état désactivé. */
    consent: z.boolean().optional(),
  })
  .strict()
  .refine(
    (v) => v.enabled === false || (typeof v.latitude === 'number' && typeof v.longitude === 'number'),
    { message: 'latitude et longitude sont requis pour activer le partage' },
  );

export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;
