import { randomInt } from 'node:crypto';
import { redis } from '../../infrastructure/redis';

// ── Constantes OTP ─────────────────────────────────────────
export const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
export const OTP_MAX_ATTEMPTS = 3;
export const OTP_SEND_PER_EMAIL_HOUR = 3;
export const OTP_SEND_PER_IP_HOUR = 10;
const HOUR = 60 * 60;

// ── Clés Redis ─────────────────────────────────────────────
const otpKey = (email: string) => `otp:${email}`;
const sendEmailKey = (email: string) => `otp:send:email:${email}`;
const sendIpKey = (ip: string) => `otp:send:ip:${ip}`;

interface OtpRecord {
  code: string;
  attempts: number;
  createdAt: number;
}

/** Génère un code OTP à 6 chiffres (cryptographically secure). */
function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** Crée et stocke un OTP pour un email (remplace l'ancien). */
export async function createOtp(email: string): Promise<{ code: string; cooldownSeconds: number }> {
  const code = generateCode();
  const record: OtpRecord = { code, attempts: 0, createdAt: Date.now() };
  await redis.set(otpKey(email), JSON.stringify(record), 'EX', OTP_TTL_SECONDS);
  return { code, cooldownSeconds: OTP_TTL_SECONDS };
}

/**
 * Vérifie un code OTP.
 * - code correct → supprime la clé, retourne { ok: true }
 * - code faux → incrémente les tentatives ; après 3 échecs, invalide le code
 */
// Vérification atomique : lecture + comparaison + incrément/suppression en une commande Redis.
const OTP_VERIFY_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return {0, 0} end
local ok, record = pcall(cjson.decode, raw)
if not ok then redis.call('DEL', KEYS[1]); return {0, 0} end
if record.code == ARGV[1] then redis.call('DEL', KEYS[1]); return {1, 0} end
local max = tonumber(ARGV[2])
local attempts = (tonumber(record.attempts) or 0) + 1
if attempts >= max then redis.call('DEL', KEYS[1]); return {0, 0} end
record.attempts = attempts
redis.call('SET', KEYS[1], cjson.encode(record), 'EX', tonumber(ARGV[3]))
return {0, max - attempts}
`;

export async function verifyOtp(email: string, code: string): Promise<{ ok: boolean; attemptsLeft?: number }> {
  const [ok, left] = await redis.eval(
    OTP_VERIFY_LUA, 1, otpKey(email), code, String(OTP_MAX_ATTEMPTS), String(OTP_TTL_SECONDS),
  ) as [number, number];
  return ok === 1 ? { ok: true } : { ok: false, attemptsLeft: left };
}

// Tentatives de ticket 2FA : incrément atomique, même logique que l'OTP.
const TICKET_ATTEMPT_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return {0, 0} end
local ok, record = pcall(cjson.decode, raw)
if not ok then redis.call('DEL', KEYS[1]); return {0, 0} end
local max = tonumber(ARGV[1])
local attempts = (tonumber(record.attempts) or 0) + 1
if attempts >= max then redis.call('DEL', KEYS[1]); return {0, max} end
record.attempts = attempts
redis.call('SET', KEYS[1], cjson.encode(record), 'EX', tonumber(ARGV[2]))
return {1, max - attempts}
`;

export async function consumeTicketAttempt(key: string, max: number, ttl: number): Promise<{ exhausted: boolean; attemptsLeft: number }> {
  const [, left] = await redis.eval(TICKET_ATTEMPT_LUA, 1, key, String(max), String(ttl)) as [number, number];
  return { exhausted: left === max, attemptsLeft: left };
}

const SEND_LIMIT_LUA = `
local emailCount = tonumber(redis.call('GET', KEYS[1]) or '0')
local ipCount = tonumber(redis.call('GET', KEYS[2]) or '0')
local hour = tonumber(ARGV[3])
if emailCount >= tonumber(ARGV[1]) then return {0, redis.call('TTL', KEYS[1])} end
if ipCount >= tonumber(ARGV[2]) then return {0, redis.call('TTL', KEYS[2])} end
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], hour) end
local m = redis.call('INCR', KEYS[2])
if m == 1 then redis.call('EXPIRE', KEYS[2], hour) end
return {1, 0}
`;

/** Limite d'envoi atomique : 3 envois/heure/email, 10/heure/IP. */
export async function checkOtpSendLimit(email: string, ip: string): Promise<{ allowed: boolean; cooldownSeconds?: number }> {
  const [allowed, ttl] = await redis.eval(
    SEND_LIMIT_LUA, 2, sendEmailKey(email), sendIpKey(ip),
    String(OTP_SEND_PER_EMAIL_HOUR), String(OTP_SEND_PER_IP_HOUR), String(HOUR),
  ) as [number, number];
  return allowed === 1 ? { allowed: true } : { allowed: false, cooldownSeconds: ttl > 0 ? ttl : HOUR };
}
