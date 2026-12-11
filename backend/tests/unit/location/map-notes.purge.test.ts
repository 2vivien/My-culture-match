import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/infrastructure/database', () => ({
  db: { execute: vi.fn(async () => ({ count: 2 })) },
}));

import { db } from '../../../src/infrastructure/database';
import { cleanupExpiredMapNotes, MAP_NOTES_PURGE_BATCH } from '../../../src/modules/location/map-notes.purge';

describe('purge bornée des notes expirées', () => {
  it('exécute un DELETE ... LIMIT 1000 et renvoie le nombre de lignes supprimées', async () => {
    expect(await cleanupExpiredMapNotes()).toBe(2);
    const execute = (db.execute as unknown as { mock: { calls: Array<[unknown]> } }).mock;
    expect(execute.calls).toHaveLength(1);
    const statement = execute.calls[0]![0] as { queryChunks: unknown[] };
    const rendered = JSON.stringify(statement.queryChunks);
    expect(rendered).toContain('DELETE FROM map_notes');
    expect(rendered).toContain('LIMIT ');
    expect(statement.queryChunks).toContain(MAP_NOTES_PURGE_BATCH);
  });
});
