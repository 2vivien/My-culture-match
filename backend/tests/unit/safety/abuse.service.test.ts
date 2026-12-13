import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  incrKeys: [] as string[],
  expireCalls: 0,
  inserted: [] as Array<Record<string, unknown>>,
}));

vi.mock('../../../src/infrastructure/redis', () => ({
  redis: {
    incr: vi.fn(async (key: string) => { state.incrKeys.push(key); return 1; }),
    expire: vi.fn(async () => { state.expireCalls += 1; return 1; }),
  },
}));

vi.mock('../../../src/infrastructure/database', () => ({
  db: {
    insert: () => ({
      values: async (row: Record<string, unknown>) => { state.inserted.push(row); },
    }),
  },
  schema: { abuseEvents: { _name: 'abuse_events' } },
}));

import { fingerprintMessage, inspectOutgoingMessage } from '../../../src/modules/safety/abuse.service';

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

describe('anti-spam — minimisation (#380)', () => {
  beforeEach(() => {
    state.incrKeys.length = 0;
    state.expireCalls = 0;
    state.inserted.length = 0;
  });

  it('fingerprintMessage est un SHA-256 hex non réversible', () => {
    const fp = fingerprintMessage('bonjour monde');
    expect(fp).toBe(sha256('bonjour monde'));
    expect(fp).toMatch(/^[0-9a-f]{64}$/);
    expect(fp).not.toContain('bonjour');
  });

  it('la clé Redis de déduplication ne contient ni texte ni base64 du message', async () => {
    const text = 'Promo incroyable visite secret.example maintenant';
    await inspectOutgoingMessage('user-1', 'conv-1', text);
    expect(state.incrKeys).toHaveLength(1);
    const key = state.incrKeys[0]!;
    // Le service hache le texte normalisé (minuscules, espaces collapsés).
    expect(key).toBe(`abuse:message:user-1:${sha256(text.toLowerCase())}`);
    expect(key).not.toContain('Promo');
    expect(key).not.toContain('secret.example');
    expect(key).not.toContain(Buffer.from(text).toString('base64url'));
  });

  it('l’événement d’abus stocke l’empreinte, jamais d’extrait du message', async () => {
    const text = 'aaaaaaaaaaaaaaaaaaaa regardez ceci';
    await inspectOutgoingMessage('user-1', 'conv-1', text);
    expect(state.inserted).toHaveLength(1);
    const row = state.inserted[0]!;
    expect(row.contentFingerprint).toBe(sha256(text));
    expect(JSON.stringify(row)).not.toContain('aaaaaaaaaa');
    expect(row.reasons).toContain('repeated_characters');
  });

  it('un message ordinaire ne crée aucun événement', async () => {
    await inspectOutgoingMessage('user-1', 'conv-1', 'Bonjour, comment vas-tu ?');
    expect(state.inserted).toHaveLength(0);
  });
});
