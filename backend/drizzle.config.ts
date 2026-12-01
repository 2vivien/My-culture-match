import { defineConfig } from 'drizzle-kit';
import { config as loadDotenv } from 'dotenv';
import path from 'node:path';

// drizzle-kit charge ce fichier via un bundle ESM : importer `src/config/env.ts`
// (qui utilise import.meta et la validation Zod complète) provoquait
// « require is not defined in ES module scope ». On charge seulement le .env ici,
// sans dépendre du module applicatif.
const backendRoot = process.cwd();
const projectRoot = path.resolve(backendRoot, '..');
loadDotenv({ path: path.join(projectRoot, '.env') });
loadDotenv({ path: path.join(backendRoot, '.env'), override: true });

export default defineConfig({
  schema: './src/infrastructure/database/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://mcm:mcm_secret@localhost:5432/mcm?sslmode=disable',
  },
  verbose: true,
  strict: true,
});