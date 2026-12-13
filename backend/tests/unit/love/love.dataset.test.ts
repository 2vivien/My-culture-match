/** #350-d — Jeu de données Love : label serveur, exclusions comptées, pseudonymisation, reproductibilité. */
import { describe, it, expect } from 'vitest';
import { buildLoveDataset, DATASET_COLUMNS, pseudonymize, versionSalt, type DatasetEvent, type DatasetInputs } from '../../../src/modules/love/love.dataset';

const T0 = new Date('2027-01-10T10:00:00.000Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const ev = (candidateId: string, event: string, reportedBy: 'client' | 'server', s: number, rank: number | null = null, clientS: number | null = null): DatasetEvent =>
  ({ snapshotId: 'snap-1', candidateId, event, reportedBy, rank, recordedAt: at(s), clientTs: clientS === null ? null : at(clientS) });

function inputs(): DatasetInputs {
  return {
    snapshots: [
      { id: 'snap-1', userId: 'viewer-1', status: 'executed', algorithmVersion: 'love-v2', policyVersion: 'p1', resultCount: 8, executedAt: T0 },
      { id: 'snap-failed', userId: 'viewer-1', status: 'failed', algorithmVersion: null, policyVersion: null, resultCount: null, executedAt: null },
    ],
    items: [
      { snapshotId: 'snap-1', candidateId: 'cand-a', rank: 1, scoreDisplay: 88, breakdown: { values: 90, goals: 80, language: 70, culture: 60, interests: 50 } },
      { snapshotId: 'snap-1', candidateId: 'cand-b', rank: 2, scoreDisplay: 80, breakdown: null },
      { snapshotId: 'snap-1', candidateId: 'cand-c', rank: 3, scoreDisplay: 75, breakdown: {} },
      { snapshotId: 'snap-1', candidateId: 'cand-d', rank: 4, scoreDisplay: 70, breakdown: {} },
      { snapshotId: 'snap-1', candidateId: 'cand-e', rank: 5, scoreDisplay: 65, breakdown: {} },
      { snapshotId: 'snap-1', candidateId: 'cand-f', rank: 6, scoreDisplay: 60, breakdown: {} },
      { snapshotId: 'snap-1', candidateId: 'cand-g', rank: 7, scoreDisplay: 55, breakdown: {} },
    ],
    events: [
      // a : rendu, vu, accepté puis demande envoyée → label request_sent.
      ev('cand-a', 'ui_rendered', 'client', 1, 1), ev('cand-a', 'seen', 'client', 2, 1), ev('cand-a', 'accept', 'server', 5, 1), ev('cand-a', 'request_sent', 'server', 5, 1),
      ev('cand-a', 'ui_rendered', 'client', 9, 1), // doublon (écarté, compté)
      // b : rendu seulement → label none, vu 0.
      ev('cand-b', 'ui_rendered', 'client', 1, 2),
      // c : aucun lot d'impressions reçu, mais une action serveur prouve le rendu → gardé, label pass.
      ev('cand-c', 'pass', 'server', 3, 3),
      // d : rang différent → exclu.
      ev('cand-d', 'ui_rendered', 'client', 1, 2),
      // e : action enregistrée avant l'arrivée du lot d'impressions (envoi groupé) → gardé.
      ev('cand-e', 'pass', 'server', 1, 5), ev('cand-e', 'ui_rendered', 'client', 4, 5, 0),
      // f : rendu annoncé par le client 10 min après l'action → incohérent, exclu.
      ev('cand-f', 'pass', 'server', 1, 6), ev('cand-f', 'ui_rendered', 'client', 700, 6, 601),
      // g : ni rendu ni action → exclu.
    ],
  };
}

const salt = versionSalt('secret-de-test-assez-long', 1);
const opts = { version: 1, from: '2027-01-01', to: '2027-03-31', salt };
const parse = (csv: string) => { const [head, ...lines] = csv.trim().split('\n'); const cols = head!.split(','); return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v]))); };

describe('#350-d : jeu de données Love', () => {
  it('une ligne par item rendu, label issu des événements serveur, exclusions comptées par motif', () => {
    const { csv, manifest } = buildLoveDataset(inputs(), opts);
    const rows = parse(csv);
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => [r.rank, r.seen, r.label, r.ev_accept, r.ev_request_sent])).toEqual([
      ['1', '1', 'request_sent', '1', '1'], ['2', '0', 'none', '0', '0'], ['3', '0', 'pass', '0', '0'], ['5', '0', 'pass', '0', '0'],
    ]);
    expect(rows[0]).toMatchObject({ breakdown_values: '90', breakdown_interests: '50', executed_day: '2027-01-10', algorithm_version: 'love-v2' });
    expect(manifest.exclusions).toEqual({ failed_snapshot: 1, not_rendered: 1, deleted_user: 1, rank_mismatch: 1, action_before_render: 1, duplicate_event: 1 });
    expect(manifest.rows).toBe(4);
    expect(manifest.columns).toEqual(DATASET_COLUMNS);
  });

  it('ne contient aucun identifiant en clair ni colonne de texte libre', () => {
    const { csv } = buildLoveDataset(inputs(), opts);
    for (const id of ['viewer-1', 'cand-a', 'cand-b', 'snap-1']) expect(csv).not.toContain(id);
    expect(parse(csv)[0]!.viewer).toBe(pseudonymize(salt, 'user', 'viewer-1'));
    for (const col of DATASET_COLUMNS) expect(col).not.toMatch(/text|message|transcript|audio|criteria|religion|ethnic|signal/);
  });

  it('est reproductible au hash près, et le sel change avec la version', () => {
    const a = buildLoveDataset(inputs(), opts);
    const shuffled = inputs(); shuffled.items.reverse(); shuffled.events.reverse();
    const b = buildLoveDataset(shuffled, opts);
    expect(b.csv).toBe(a.csv);
    expect(b.manifest.sha256).toBe(a.manifest.sha256);
    const v2 = buildLoveDataset(inputs(), { ...opts, version: 2, salt: versionSalt('secret-de-test-assez-long', 2) });
    expect(parse(v2.csv)[0]!.viewer).not.toBe(parse(a.csv)[0]!.viewer);
  });

  it('refuse un secret absent ou trop court', () => {
    expect(() => versionSalt('', 1)).toThrow(/LOVE_DATASET_SECRET/);
    expect(() => versionSalt('court', 1)).toThrow(/LOVE_DATASET_SECRET/);
  });
});
