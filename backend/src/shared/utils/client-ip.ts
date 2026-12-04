import { env } from '../../config/env';

/** Normalise une adresse (retire le préfixe IPv4-mappé en IPv6 et le port éventuel). */
function normalize(value: string | undefined): string {
  if (!value) return '';
  let ip = value.trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip.startsWith('[')) {
    const end = ip.indexOf(']');
    if (end >= 0) ip = ip.slice(1, end);
  }
  return ip;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let out = 0;
  for (const part of parts) {
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    out = (out << 8) | n;
  }
  return out >>> 0;
}

function matchesEntry(ip: string, entry: string): boolean {
  const target = normalize(ip);
  const rule = normalize(entry);
  if (!target || !rule) return false;
  if (target === rule) return true;
  if (!rule.includes('/')) return false;
  const [base, bitsRaw] = rule.split('/');
  const baseInt = ipv4ToInt(base ?? '');
  const bits = Number(bitsRaw);
  const targetInt = ipv4ToInt(target);
  if (baseInt === null || targetInt === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (baseInt & mask) === (targetInt & mask);
}

function trustedProxies(): string[] {
  return env.TRUSTED_PROXIES.split(',').map((s) => s.trim()).filter(Boolean);
}

function isTrustedProxy(ip: string): boolean {
  const target = normalize(ip);
  if (!target) return false;
  return trustedProxies().some((proxy) => matchesEntry(target, proxy));
}

/**
 * Résout l'IP client. Les en-têtes de proxy ne sont pris en compte QUE si le
 * pair TCP est un proxy explicitement configuré ; sinon un client ne peut pas
 * choisir arbitrairement l'IP utilisée pour la géolocalisation.
 */
export function clientIpFrom(headers: {
  forwardedFor?: string | undefined;
  realIp?: string | undefined;
  cfConnectingIp?: string | undefined;
}, peer?: string): string {
  const remote = normalize(peer);
  if (!isTrustedProxy(remote)) return remote || 'unknown';

  const chain = (headers.forwardedFor ?? '')
    .split(',')
    .map((part) => normalize(part))
    .filter(Boolean);
  // X-Forwarded-For : le dernier saut non fiable est l'IP d'origine.
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const hop = chain[i]!;
    if (!isTrustedProxy(hop)) return hop;
  }
  return normalize(headers.cfConnectingIp) || normalize(headers.realIp) || remote || 'unknown';
}
