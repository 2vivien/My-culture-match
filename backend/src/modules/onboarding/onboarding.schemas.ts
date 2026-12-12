import { z } from 'zod';
import { emailSchema } from '../auth/auth.schemas';
import { situationDetailsSchema } from '../../shared/utils/situation';

const GENDER = ['male', 'female', 'non-binary', 'prefer-not-to-say'] as const;
const SEEKING = ['friendship', 'love', 'companionship', 'mentorship', 'cultural'] as const;
const INTENTION = ['dating', 'friendship', 'networking', 'marriage', 'mentorship'] as const;

const rootsSchema = z
  .object({
    country: z.string().min(1, 'roots.country est requis'),
    region: z.string().optional(),
    ethnicity: z.string().optional(),
    village: z.string().optional(),
  })
  .strict();

const occupationSchema = z
  .object({
    domain: z.string().trim().min(1).max(50),
    title: z.string().trim().min(1).max(100),
  })
  .strict();

/** POST /api/onboarding — validation stricte (spec Phase 2). */
export const onboardingSchema = z
  .object({
    email: emailSchema,
    name: z.string().trim().min(2, 'Nom : 2 caractères minimum').max(50, 'Nom : 50 caractères maximum'),
    username: z
      .string()
      .trim()
      .min(3, 'Username : 3 caractères minimum')
      .max(30, 'Username : 30 caractères maximum')
      .regex(/^[a-zA-Z0-9._]+$/, 'Username : uniquement lettres, chiffres, . et _'),
    avatarSeed: z.string().max(64).optional(),
    gender: z.enum(GENDER),
    seeking: z.enum(SEEKING),
    birthdate: z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), 'Date de naissance invalide'),
    roots: rootsSchema,
    // Localisation détectée par IP (pré-remplie, modifiable) — optionnelle
    location: z.string().trim().max(100).optional(),
    // La résidence n'est jamais demandée à la personne : elle vient de l'IP
    // uniquement (voir shared/utils/geo.ts), distincte des origines (`roots`).
    // Aucun champ de résidence ici : un ancien client qui en envoie est ignoré
    // silencieusement (strip par défaut, pas de `.strict()` sur cet objet).
    languages: z.array(z.string().trim().min(1)).min(1, 'Au moins une langue'),
    intention: z.enum(INTENTION),
    // Détails du profil collectés dans le formulaire : mêmes contraintes que
    // PATCH /api/users/me, sans valeur nulle (champs non saisis = absents).
    occupation: occupationSchema.optional(),
    values: z.array(z.string().trim().min(1).max(50)).max(12).optional(),
    preference: z.string().trim().max(100).optional(),
    diaspora: z.string().trim().max(100).optional(),
    familyQuiz: z.string().trim().max(100).optional(),
    situation: z.string().trim().max(100).optional(),
    situationDetails: situationDetailsSchema.optional(),
    criteria: z.array(z.string().trim().min(1).max(50)).max(13).optional(),
    bio: z.string().trim().min(10).max(500).optional(),
    acceptedTermsAt: z.coerce.date().refine((d) => d.getTime() <= Date.now(), 'acceptedTermsAt doit être ≤ now'),
  });

export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type RootsInput = z.infer<typeof rootsSchema>;
