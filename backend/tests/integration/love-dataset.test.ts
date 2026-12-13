/** #350-d — Export Love sur une vraie base : lecture seule, période, reproductibilité de la commande. */
import { describe, it, expect, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { db, schema } from '../../src/infrastructure/database';
import { buildLoveDataset, pseudonymize, versionSalt } from '../../src/modules/love/love.dataset';
import { loadLoveDatasetInputs } from '../../src/modules/love/love.dataset.repository';
import { generateId } from '../../src/shared/utils/ids';

const SECRET = 'secret-integration-dataset-love';
const DAY = 86_400_000;
// Période lointaine propre au test : rien d'autre en base n'y tombe.
const T0 = new Date(Date.UTC(2031, 0, 15, 12));

async function user(): Promise<string> {
  const id = generateId();
  await db.insert(schema.users).values({ id, email: `ds-${id}@example.com`, name: 'Test', username: `ds${id}`.slice(0, 30), avatarSeed: 'seed' } as typeof schema.users.$inferInsert);
  return id;
}

let viewer = ''; let a = ''; let b = '';
afterAll(async () => {
  for (const id of [viewer, a, b].filter(Boolean)) await db.delete(schema.users).where(sql`${schema.users.id} = ${id}`);
});

describe('#350-d : export du jeu de données Love', () => {
  it('lit la période seule, sans rien écrire, et la commande redonne le même fichier', async () => {
    viewer = await user(); a = await user(); b = await user();
    const [snap] = await db.insert(schema.matchingSnapshots).values({
      userId: viewer, source: 'conversation', status: 'executed', criteria: { genders: ['female'] }, criteriaHash: 'h', algorithmVersion: 'love-v2', policyVersion: 'love-v2-1',
      resultCount: 2, executedAt: T0, expiresAt: new Date(T0.getTime() + DAY),
    }).returning();
    await db.insert(schema.matchingSnapshots).values({
      userId: viewer, source: 'conversation', status: 'executed', criteria: {}, criteriaHash: 'h', algorithmVersion: 'love-v2', policyVersion: 'love-v2-1', resultCount: 0,
      executedAt: new Date(T0.getTime() + 40 * DAY), expiresAt: new Date(T0.getTime() + 41 * DAY),
    });
    await db.insert(schema.matchingSnapshotItems).values([
      { snapshotId: snap!.id, rank: 1, candidateId: a, scoreDisplay: 81, reasons: ['valeurs communes'], breakdown: { values: 80 } },
      { snapshotId: snap!.id, rank: 2, candidateId: b, scoreDisplay: 70, reasons: [] },
    ]);
    const ev = (candidateId: string, rank: number, event: 'ui_rendered' | 'seen' | 'accept', reportedBy: 'client' | 'server', s: number) => ({
      userId: viewer, snapshotId: snap!.id, candidateId, rank, event, source: 'ui' as const, reportedBy,
      idempotencyKey: `${event}:${snap!.id}:${candidateId}`, recordedAt: new Date(T0.getTime() + s * 1000),
    });
    await db.insert(schema.matchingFeedbackEvents).values([ev(a, 1, 'ui_rendered', 'client', 1), ev(a, 1, 'seen', 'client', 2), ev(a, 1, 'accept', 'server', 3), ev(b, 2, 'ui_rendered', 'client', 1)]);

    const countEvents = async () => (await db.select({ n: sql<number>`count(*)::int` }).from(schema.matchingFeedbackEvents))[0]!.n;
    const before = await countEvents();
    const inputs = await loadLoveDatasetInputs(new Date(Date.UTC(2031, 0, 1)), new Date(Date.UTC(2031, 1, 1)));
    expect(inputs.snapshots.map((s) => s.id)).toEqual([snap!.id]);
    const { csv, manifest } = buildLoveDataset(inputs, { version: 1, from: '2031-01-01', to: '2031-01-31', salt: versionSalt(SECRET, 1) });
    expect(manifest.rows).toBe(2);
    expect(csv).toContain(`,${pseudonymize(versionSalt(SECRET, 1), 'user', a)},`);
    expect(csv).not.toContain(a);
    expect(csv).not.toContain('female');
    expect(await countEvents()).toBe(before);

    const run = (out: string) => execFileSync('npx', ['tsx', 'scripts/dataset-love.ts', '--version', '1', '--from', '2031-01-01', '--to', '2031-01-31', '--out', out], {
      encoding: 'utf8', timeout: 60_000, env: { ...process.env, LOVE_DATASET_SECRET: SECRET },
    });
    const out1 = mkdtempSync(join(tmpdir(), 'love-ds-')); const out2 = mkdtempSync(join(tmpdir(), 'love-ds-'));
    run(out1); run(out2);
    const file = 'love-v1-2031-01-01-2031-01-31';
    expect(readFileSync(join(out1, `${file}.csv`), 'utf8')).toBe(csv);
    expect(readFileSync(join(out2, `${file}.csv`))).toEqual(readFileSync(join(out1, `${file}.csv`)));
    expect(readFileSync(join(out2, `${file}.manifest.json`), 'utf8')).toBe(readFileSync(join(out1, `${file}.manifest.json`), 'utf8'));
    expect(JSON.parse(readFileSync(join(out1, `${file}.manifest.json`), 'utf8')).sha256).toBe(manifest.sha256);
  }, 120_000);
});
