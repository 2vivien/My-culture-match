import { beforeEach, describe, expect, it, vi } from 'vitest';

function sqlText(q: unknown): string {
  const chunks = (q as { queryChunks?: unknown[] }).queryChunks ?? [];
  return chunks.map((c) => (c && typeof c === 'object' && 'value' in c ? (c as { value: string[] }).value.join('') : '?')).join('');
}

const h = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock('../../../src/infrastructure/database', () => ({ db: { execute: h.execute } }));

import { rebuildRelationshipMemory, refreshAfterMessage } from '../../../src/modules/relationship-memory/relationship-memory.service';
import { rebuildRelationshipMemoryV2 } from '../../../src/modules/relationship-memory/relationship-memory.v2';

type Row = { algorithm_version: string; source: string; title: string };
let rows: Row[];
const messages = [
  { id: 'm1', senderId: 'alice', text: 'Bonjour, randonnée et merci', type: 'text', createdAt: new Date(Date.UTC(2026, 0, 1, 9)) },
  { id: 'm2', senderId: 'bob', text: 'Salut, randonnée aussi', type: 'text', createdAt: new Date(Date.UTC(2026, 0, 1, 10)) },
];

/** Base factice : applique la sémantique des DELETE/INSERT pour observer la précédence. */
function fakeDb() {
  h.execute.mockImplementation(async (q: unknown) => {
    const t = sqlText(q).trimStart();
    if (t.includes('FROM conversation_participants')) return [{ userId: 'alice' }, { userId: 'bob' }];
    if (t.includes('FROM love_matches')) return [{ isLove: false }];
    if (t.includes('FROM messages')) return messages;
    if (t.startsWith('DELETE FROM relationship_memories')) {
      rows = t.includes("algorithm_version <> 'v2'") ? rows.filter((r) => r.algorithm_version === 'v2') : [];
      return [];
    }
    if (t.startsWith('INSERT INTO relationship_memories')) {
      const isV2 = t.includes("'algorithm-v2'");
      rows.push({ algorithm_version: isV2 ? 'v2' : 'v1', source: isV2 ? 'algorithm-v2' : 'algorithm', title: isV2 ? 'V2' : 'V1' });
      return [];
    }
    return [];
  });
}

beforeEach(() => { vi.clearAllMocks(); rows = []; });

describe('précédence des rebuilds V1/V2 sur relationship_memories', () => {
  it('un message (rebuild V1 auto) conserve les phases V2 de la paire', async () => {
    fakeDb();
    await rebuildRelationshipMemoryV2('c1', 'alice');
    const v2Count = rows.length;
    expect(v2Count).toBeGreaterThan(0);
    await refreshAfterMessage('c1', 'alice');
    expect(rows.filter((r) => r.algorithm_version === 'v2')).toHaveLength(v2Count);
    expect(rows.filter((r) => r.algorithm_version === 'v1').length).toBeGreaterThan(0);
    const deletes = h.execute.mock.calls.map((c) => sqlText(c[0])).filter((s) => s.startsWith('DELETE FROM relationship_memories'));
    expect(deletes.at(-1)).toContain("algorithm_version <> 'v2'");
  });

  it('le rebuild V1 sans V2 existant remplace les souvenirs précédents', async () => {
    fakeDb();
    rows = [{ algorithm_version: 'v1', source: 'algorithm', title: 'ancien' }];
    await rebuildRelationshipMemory('c1', 'alice');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.title === 'ancien')).toBe(false);
    expect(rows.every((r) => r.algorithm_version === 'v1')).toBe(true);
  });

  it('le rebuild V2 explicite écrase les souvenirs V1 de la paire', async () => {
    fakeDb();
    rows = [{ algorithm_version: 'v1', source: 'algorithm', title: 'v1' }];
    await rebuildRelationshipMemoryV2('c1', 'alice');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.title === 'v1')).toBe(false);
    expect(rows.every((r) => r.algorithm_version === 'v2' && r.source === 'algorithm-v2')).toBe(true);
  });
});
