import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Charge d'abord l'environnement partagé à la racine du monorepo, puis
// d'éventuels surcharges locales dans backend/.env (priorité au fichier local).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..', '..');
const projectRoot = path.resolve(backendRoot, '..');
loadDotenv({ path: path.join(projectRoot, '.env') });
loadDotenv({ path: path.join(backendRoot, '.env'), override: true });

const portNumber = z.coerce.number().int().positive();
const booleanFlag = z.preprocess((v) => {
  if (v === undefined || v === '') return undefined;
  if (v === 'true' || v === '1' || v === 'on') return true;
  if (v === 'false' || v === '0' || v === 'off') return false;
  return undefined;
}, z.boolean().optional());

/** Une variable vide (`AI_API_KEY=`) vaut absente. */
const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: portNumber.default(3000),
  API_URL: z.string().url().default('http://localhost:3000'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** IPs/CIDRs des proxies autorisés à fournir X-Forwarded-For (séparés par des virgules). Vide = aucun. */
  TRUSTED_PROXIES: z.string().default(''),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL est obligatoire'),
  DATABASE_POOL_SIZE: portNumber.default(20),

  REDIS_URL: z.string().min(1, 'REDIS_URL est obligatoire'),
  REDIS_POOL_SIZE: portNumber.default(10),

  BETTER_AUTH_SECRET: z
    .string()
    .min(32, 'BETTER_AUTH_SECRET doit contenir au moins 32 caractères'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:3000'),
  /**
   * Secret du décalage de floutage des positions (HMAC). Facultatif : à défaut on réutilise BETTER_AUTH_SECRET.
   * Un secret dédié évite qu'une rotation du secret d'authentification déplace tous les marqueurs, et qu'une fuite
   * de l'un compromette l'autre. Vide = non défini.
   */
  LOCATION_JITTER_SECRET: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(32, 'LOCATION_JITTER_SECRET doit contenir au moins 32 caractères').optional()),

  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  APPLE_CLIENT_ID: z.string().optional().default(''),
  APPLE_CLIENT_SECRET: z.string().optional().default(''),

  BREVO_API_KEY: z.string().min(1, 'BREVO_API_KEY est obligatoire'),
  BREVO_SENDER_EMAIL: z.string().email().default('noreply@myculturematch.com'),
  BREVO_SENDER_NAME: z.string().default('My Culture Match'),
  /** brevo = API externe ; local = outbox fichier (e2e/CI, aucun envoi réel). */
  EMAIL_TRANSPORT: z.enum(['brevo', 'local']).default('brevo'),
  EMAIL_OUTBOX_PATH: z.string().default('.e2e-mail-outbox.jsonl'),

  MINIO_ENDPOINT: z.string().default('localhost'),
  MINIO_PORT: portNumber.default(9000),
  MINIO_USE_SSL: booleanFlag.default(false),
  MINIO_ACCESS_KEY: z.string().default('minioadmin'),
  MINIO_SECRET_KEY: z.string().default('minioadmin'),
  MINIO_BUCKET_NAME: z.string().default('mcm-media'),
  /** URL publique des médias si différente de l'hôte MinIO (CDN) ; sert à reconnaître les fichiers à supprimer. */
  MEDIA_PUBLIC_URL: z.string().optional().default(''),

  MEILISEARCH_HOST: z.string().url().default('http://localhost:7700'),
  MEILISEARCH_API_KEY: z.string().default('masterKey'),

  ARCJET_KEY: z.string().optional().default(''),

  SENTRY_DSN: z.string().optional().default(''),
  BETTER_STACK_SOURCE_TOKEN: z.string().optional().default(''),

  METRICS_TOKEN: z.string().optional().default(''),

  CULTURE_ENGINE_BATCH_ENABLED: booleanFlag.default(true),
  CULTURE_ENGINE_VERSION: z.string().default('v1'),

  // Love (spec A1/A2/A5) : le nom LOVE_DAILY_SEARCH_LIMIT est conservé mais porte
  // désormais une fenêtre glissante de LOVE_SEARCH_WINDOW_DAYS jours (défaut 7), pas un jour UTC.
  // 0 = illimité. LOVE_RANKER_V2='on' (défaut) = moteur réciproque V2, 'off' = chemin legacy compatLove.
  LOVE_DAILY_SEARCH_LIMIT: z.coerce.number().int().min(0).default(3),
  LOVE_DAILY_REQUEST_LIMIT: z.coerce.number().int().min(0).default(30),
  LOVE_SEARCH_WINDOW_DAYS: z.coerce.number().int().min(1).default(7),
  LOVE_CONVERSATION_LLM_LIMIT: z.coerce.number().int().min(0).default(12),
  LOVE_RANKER_V2: z.enum(['on', 'off']).default('on'),
  // #347 : retrait de POST /love/swipe. 'log' (défaut) = appel accepté mais compté et journalisé ;
  // 'enforce' = 410 USE_SNAPSHOT_ACTIONS, à activer après une semaine sans appel.
  // #348 : LLM indépendant du provider (validé ici, relu à l'appel par infrastructure/ai/config.ts).
  // Absent = analyse déterministe seule. LOVE_AI_* reste un alias pendant une release.
  AI_PROVIDER: z.preprocess(emptyToUndefined, z.enum(['openai_compatible', 'anthropic', 'fake']).optional()),
  AI_MODEL: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  AI_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  AI_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  AI_TIMEOUT_MS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(500).max(60000).optional()),
  LOVE_SWIPE_REQUIRES_SNAPSHOT: z.enum(['log', 'enforce']).default('log'),
  // #349-c : voix (relu à l'appel par infrastructure/ai/speech-config.ts). Absent = désactivée.
  STT_PROVIDER: z.preprocess(emptyToUndefined, z.enum(['openai_compatible', 'fake']).optional()),
  STT_MODEL: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  STT_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  STT_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  STT_TIMEOUT_MS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1000).max(120000).optional()),
  TTS_PROVIDER: z.preprocess(emptyToUndefined, z.enum(['openai_compatible', 'fake']).optional()),
  TTS_MODEL: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  TTS_VOICE: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  TTS_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  TTS_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  // #349-d : assistant privé de messagerie. Désactivé par défaut : à ouvrir après validation produit.
  AGENT_MESSAGING_ENABLED: booleanFlag.default(false),
  // Transcriptions par utilisateur et par jour (UTC).
  AGENT_STT_DAILY_LIMIT: z.coerce.number().int().min(0).default(30),
  // Tours d'onboarding assisté, tours de l'assistant de messagerie et lectures à voix haute, par jour (UTC). 0 = illimité.
  AGENT_ONBOARDING_DAILY_LIMIT: z.coerce.number().int().min(0).default(40),
  AGENT_MESSAGING_DAILY_LIMIT: z.coerce.number().int().min(0).default(30),
  AGENT_TTS_DAILY_LIMIT: z.coerce.number().int().min(0).default(30),

  // Ranking communauté (ADR-007) : désactivés par défaut, bascule réversible.
  FEATURE_EXPLORE_V2: booleanFlag.default(false),
  FEATURE_COMMUNITY_SIGNAL: booleanFlag.default(false),
  // Recommandation de posts (ADR-008) : retrieval multi-sources, défaut off.
  FEATURE_FEED_V2: booleanFlag.default(false),
  FEATURE_MESSAGE_RANKING: booleanFlag.default(false),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV !== 'production') return;
  if (value.MINIO_ACCESS_KEY === 'minioadmin' || value.MINIO_SECRET_KEY === 'minioadmin') {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['MINIO_ACCESS_KEY'], message: 'Identifiants MinIO de développement interdits en production' });
  }
  if (value.MEILISEARCH_API_KEY === 'masterKey') {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['MEILISEARCH_API_KEY'], message: 'Clé Meilisearch par défaut interdite en production' });
  }
});

export type Env = z.infer<typeof envSchema>;

/**
 * Parse et valide les variables d'environnement au démarrage.
 * Fail fast : si une variable obligatoire manque, le processus s'arrête
 * avec un message clair listant les erreurs.
 */
export function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`[ENV] Configuration invalide :\n${details}`);
  }

  return result.data;
}

/** Singleton de configuration, chargé une seule fois. */
export const env: Env = loadEnv();
