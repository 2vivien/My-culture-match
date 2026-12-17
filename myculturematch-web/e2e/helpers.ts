import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

const HERE = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(HERE), '..', '..');
const BACKEND_DIR = process.env.PLAYWRIGHT_BACKEND_DIR ?? path.join(ROOT, 'backend');

function nodeScript(cwd: string, script: string): string {
  // execFileSync sans shell : le script contient des guillemets (URL Redis JSON-stringifiée)
  // que `node -e "..."` perdrait dans le quoting du shell (SyntaxError CI).
  return execFileSync('node', ['-e', script], { cwd, encoding: 'utf8', timeout: 15_000 }).trim();
}

/**
 * URL Redis des fixtures e2e : explicite (E2E_REDIS_URL, sinon REDIS_URL)
 * et isolée du Redis de dev par défaut (DB 15). Le backend lancé pour les
 * e2e doit utiliser la MÊME base (CI : REDIS_URL=…/15 dans le job e2e).
 */
const E2E_REDIS_URL =
  process.env.E2E_REDIS_URL ?? process.env.REDIS_URL ?? 'redis://localhost:6379/15';

/** Supprime les rate-limits OTP (email + IP) et l'ancien code en Redis. */
export function resetOtpState(email: string): void {
  const script =
    `const Redis=require('ioredis');const r=new Redis(${JSON.stringify(E2E_REDIS_URL)});` +
    `(async()=>{try{const keys=await r.keys('otp:send:email:${email}');const ip=await r.keys('otp:send:ip:*');` +
    `const all=[...keys,...ip,'otp:${email}'];if(all.length)await r.del(all);` +
    `console.log('cleared '+all.length);}catch(e){console.error(e.message);process.exit(1);}finally{await r.quit();}})();`;
  nodeScript(BACKEND_DIR, script);
}

/** Lit le dernier code OTP généré pour un email dans Redis. */
export function getLatestOtp(email: string): string {
  const script =
    `const Redis=require('ioredis');const r=new Redis(${JSON.stringify(E2E_REDIS_URL)});` +
    `r.get('otp:${email}').then(v=>{console.log(v?JSON.parse(v).code:'');return r.quit();})` +
    `.catch(e=>{console.error(e.message);process.exit(1);});`;
  const out = nodeScript(BACKEND_DIR, script);
  if (!out) throw new Error(`Aucun code OTP trouvé pour ${email}`);
  return out;
}

export const uniqueEmail = (prefix: string) => `${prefix}.${Date.now()}@e2e.local`;

const API_URL = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3000';

/** Connexion 100% API (OTP lu dans Redis) → token. */
export async function apiOtpLogin(email: string): Promise<string> {
  resetOtpState(email);
  await fetch(`${API_URL}/api/auth/send-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const code = getLatestOtp(email);
  const res = await fetch(`${API_URL}/api/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  if (!res.ok) throw new Error(`verify-otp ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new Error('verify-otp : aucun token');
  return data.token;
}

/** Crée un compte distant et publie un post Text avec. Retourne token + postId. */
export async function createRemoteUserAndPost(email: string, body: string): Promise<{ token: string; postId: string }> {
  const token = await apiOtpLogin(email);
  const res = await fetch(`${API_URL}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'Text', title: 'Post partagée e2e', body }),
  });
  if (!res.ok) throw new Error(`create post ${res.status}: ${await res.text()}`);
  const post = (await res.json()) as { id: string };
  return { token, postId: post.id };
}

/** Crée un compte distant et publie un sondage (`poll`) avec. Retourne token + postId. */
export async function createRemotePoll(
  email: string,
  question: string,
  options: string[],
): Promise<{ token: string; postId: string }> {
  const token = await apiOtpLogin(email);
  const res = await fetch(`${API_URL}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'poll', title: 'Sondage e2e', pollQuestion: question, pollOptions: options }),
  });
  if (!res.ok) throw new Error(`create poll ${res.status}: ${await res.text()}`);
  const post = (await res.json()) as { id: string };
  return { token, postId: post.id };
}

/** Connexion par l'UI : email → OTP (code lu dans Redis) → app attendue. */
export async function loginByOtp(page: Page, email: string, expectApp: boolean) {
  resetOtpState(email);
  await page.goto('/');
  // Le home est le feed réel en visiteur : la connexion s'ouvre en popup.
  await page.getByRole('button', { name: 'Se connecter' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Adresse Email')).toBeVisible();
  await dialog.getByLabel('Adresse Email').fill(email);
  await dialog.getByRole('button', { name: 'Continuer', exact: true }).click();

  await expect(dialog.getByLabel('Code de vérification')).toBeVisible({ timeout: 15_000 });
  const code = getLatestOtp(email);
  await dialog.getByLabel('Code de vérification').fill(code);
  await dialog.getByRole('button', { name: 'Vérifier', exact: true }).click();

  if (expectApp) {
    await expect(page.locator('nav').getByTitle('Home')).toBeVisible({ timeout: 15_000 });
  }
}

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://mcm:mcm_secret@localhost:5432/mcm?sslmode=disable';

/**
 * Change le rôle d'un compte directement en base et vide le cache de rôle Redis (role:<id>, 5 min).
 * execFileSync sans shell : le script contient des $ et des guillemets.
 */
export function setUserRole(email: string, role: 'user' | 'admin'): void {
  const script =
    `const postgres=require('postgres');const Redis=require('ioredis');` +
    `const sql=postgres(process.env.E2E_DB,{max:1});const r=new Redis(${JSON.stringify(E2E_REDIS_URL)});` +
    `(async()=>{try{const rows=await sql.unsafe('update users set role=$1 where email=$2 returning id',[process.env.E2E_ROLE,process.env.E2E_EMAIL]);` +
    `if(rows.length===0)throw new Error('compte introuvable');await r.del(rows.map(x=>'role:'+x.id));}` +
    `catch(e){console.error(e.message);process.exitCode=1;}finally{await sql.end();await r.quit();}})();`;
  execFileSync('node', ['-e', script], {
    cwd: BACKEND_DIR,
    encoding: 'utf8',
    timeout: 15_000,
    env: { ...process.env, E2E_DB: DATABASE_URL, E2E_ROLE: role, E2E_EMAIL: email },
  });
}

/**
 * Donne le rôle admin au compte connecté. La session est restaurée depuis le cookie HttpOnly et le rôle
 * relu depuis l'API : modifier le store localStorage ne suffit plus (le rôle était écrasé au rechargement,
 * l'entrée Admin disparaissait pendant le clic), et les routes /api/admin exigent un vrai rôle en base.
 */
export async function forceAdminRole(page: Page, email = 'test.flow@example.com'): Promise<void> {
  setUserRole(email, 'admin');
  await page.reload();
}
