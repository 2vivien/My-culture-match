/**
 * #350-d — Jeu de données d'entraînement Love, reproductible et pseudonymisé.
 *
 * Une ligne par item de snapshot exécuté sur la période : position, scores du moteur, rendu, vue,
 * et un label issu des seuls événements serveur. Jamais exporté : texte des messages,
 * transcriptions, signaux d'inférence, audio, critères de recherche (genre, religion…), horodatage
 * fin. Les identifiants sont remplacés par un HMAC dont le sel dépend de la version : deux
 * versions ne sont pas reliables entre elles. Mêmes données + même version → mêmes octets.
 *
 * Biais d'exposition (docs/love-algorithm/05-learning-and-bandits.md) : la position et la vue sont
 * des colonnes. Un item renvoyé mais jamais affiché est exclu, pas compté comme négatif.
 * Une action serveur (accept, pass, defer) ne part que d'une carte affichée : elle prouve le rendu,
 * même si le lot d'impressions du client est arrivé après elle (envoi groupé) ou jamais.
 */
import { createHash, createHmac } from 'node:crypto';

/** Événements serveur qui font le label, du plus fort au plus faible. */
export const LABEL_PRIORITY = ['report', 'block', 'matched', 'request_sent', 'accept', 'pass'] as const;
export type DatasetLabel = (typeof LABEL_PRIORITY)[number] | 'none';
const CLIENT_EVENTS = new Set(['ui_rendered', 'seen', 'profile_open']);
const ACTION_EVENTS = new Set(['accept', 'pass', 'defer']);
/** Dérive d'horloge tolérée entre l'horodatage client du rendu et l'action enregistrée par le serveur. */
export const RENDER_CLOCK_SKEW_MS = 5 * 60_000;
const BREAKDOWN_KEYS = ['values', 'goals', 'language', 'culture', 'interests'] as const;

export const DATASET_COLUMNS = [
  'snapshot', 'viewer', 'candidate', 'executed_day', 'algorithm_version', 'policy_version', 'result_count', 'rank',
  'score_display', ...BREAKDOWN_KEYS.map((k) => `breakdown_${k}`), 'rendered', 'seen', 'profile_open',
  ...LABEL_PRIORITY.map((e) => `ev_${e}`), 'label',
] as const;

export type ExclusionReason = 'failed_snapshot' | 'not_rendered' | 'deleted_user' | 'rank_mismatch' | 'action_before_render' | 'duplicate_event';

export type DatasetSnapshot = {
  id: string; userId: string; status: string; algorithmVersion: string | null; policyVersion: string | null;
  resultCount: number | null; executedAt: Date | null;
};
export type DatasetItem = { snapshotId: string; candidateId: string; rank: number; scoreDisplay: number | null; breakdown: unknown };
export type DatasetEvent = {
  snapshotId: string; candidateId: string | null; event: string; reportedBy: string; rank: number | null; recordedAt: Date;
  /** Horodatage annoncé par le client (impressions), null pour un événement serveur. */
  clientTs?: Date | null;
};
export type DatasetInputs = { snapshots: DatasetSnapshot[]; items: DatasetItem[]; events: DatasetEvent[] };

export type DatasetManifest = {
  dataset: 'love-matching';
  version: number;
  period: { from: string; to: string };
  columns: readonly string[];
  rows: number;
  exclusions: Record<ExclusionReason, number>;
  label: { source: 'server_events'; priority: readonly string[] };
  pseudonymisation: 'hmac-sha256, sel propre à la version';
  sha256: string;
};

/** Sel de la version, dérivé d'un secret : sans secret, pas d'export (jamais de sel par défaut). */
export function versionSalt(secret: string, version: number): Buffer {
  if (!secret || secret.length < 16) throw new Error('LOVE_DATASET_SECRET manquant ou trop court (16 caractères minimum)');
  return createHmac('sha256', secret).update(`love-dataset:v${version}`).digest();
}

export function pseudonymize(salt: Buffer, kind: string, id: string): string {
  return createHmac('sha256', salt).update(`${kind}:${id}`).digest('hex').slice(0, 24);
}

const csvCell = (v: string | number | null): string => {
  if (v === null) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function breakdownValue(breakdown: unknown, key: string): number | null {
  const v = breakdown && typeof breakdown === 'object' ? (breakdown as Record<string, unknown>)[key] : undefined;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Construction pure et déterministe : aucune lecture d'horloge, de réseau ni de navigateur. */
export function buildLoveDataset(
  inputs: DatasetInputs, options: { version: number; from: string; to: string; salt: Buffer },
): { csv: string; manifest: DatasetManifest } {
  const exclusions: Record<ExclusionReason, number> = {
    failed_snapshot: 0, not_rendered: 0, deleted_user: 0, rank_mismatch: 0, action_before_render: 0, duplicate_event: 0,
  };
  const snapshots = new Map<string, DatasetSnapshot>();
  for (const s of inputs.snapshots) {
    if (s.status === 'failed') exclusions.failed_snapshot += 1;
    else if (s.status === 'executed' && s.executedAt) snapshots.set(s.id, s);
  }

  const eventsByItem = new Map<string, DatasetEvent[]>();
  for (const e of inputs.events) {
    if (!e.candidateId) continue;
    const key = `${e.snapshotId}\u0000${e.candidateId}`;
    const list = eventsByItem.get(key) ?? [];
    list.push(e);
    eventsByItem.set(key, list);
  }

  type Row = { sortKey: string; cells: (string | number | null)[] };
  const rows: Row[] = [];
  // Effacement de compte = suppression en cascade : un candidat effacé laisse un trou entre
  // result_count et les items restants (le snapshot d'une personne effacée disparaît en entier).
  const itemsPerSnapshot = new Map<string, number>();
  for (const item of inputs.items) itemsPerSnapshot.set(item.snapshotId, (itemsPerSnapshot.get(item.snapshotId) ?? 0) + 1);
  for (const snap of snapshots.values()) exclusions.deleted_user += Math.max(0, (snap.resultCount ?? 0) - (itemsPerSnapshot.get(snap.id) ?? 0));

  for (const item of inputs.items) {
    const snap = snapshots.get(item.snapshotId);
    if (!snap) continue;

    const events = eventsByItem.get(`${item.snapshotId}\u0000${item.candidateId}`) ?? [];
    if (events.some((e) => e.rank !== null && e.rank !== item.rank)) { exclusions.rank_mismatch += 1; continue; }

    // Un événement par type : les doublons sont écartés (comptés), le premier enregistré fait foi.
    const first = new Map<string, DatasetEvent>();
    for (const e of [...events].sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime())) {
      if (first.has(e.event)) { exclusions.duplicate_event += 1; continue; }
      first.set(e.event, e);
    }
    const rendered = first.get('ui_rendered');
    const actions = [...first.values()].filter((e) => ACTION_EVENTS.has(e.event) && e.reportedBy === 'server');
    // Le lot d'impressions part après coup (environ 1,5 s) : l'heure serveur du rendu ne dit rien de
    // l'ordre réel. Seul un rendu annoncé par le client nettement après l'action est incohérent.
    if (!rendered && actions.length === 0) { exclusions.not_rendered += 1; continue; }
    const renderedClientAt = rendered?.clientTs?.getTime();
    const actionBeforeRender = renderedClientAt !== undefined
      && actions.some((e) => e.recordedAt.getTime() + RENDER_CLOCK_SKEW_MS < renderedClientAt);
    if (actionBeforeRender) { exclusions.action_before_render += 1; continue; }

    const server = new Set([...first.values()].filter((e) => e.reportedBy === 'server' && !CLIENT_EVENTS.has(e.event)).map((e) => e.event));
    const label: DatasetLabel = LABEL_PRIORITY.find((e) => server.has(e)) ?? 'none';
    const snapshotPseudo = pseudonymize(options.salt, 'snapshot', snap.id);
    const day = snap.executedAt!.toISOString().slice(0, 10);
    rows.push({
      sortKey: `${day}|${snapshotPseudo}|${String(item.rank).padStart(6, '0')}`,
      cells: [
        snapshotPseudo, pseudonymize(options.salt, 'user', snap.userId), pseudonymize(options.salt, 'user', item.candidateId), day,
        snap.algorithmVersion, snap.policyVersion, snap.resultCount, item.rank, item.scoreDisplay,
        ...BREAKDOWN_KEYS.map((k) => breakdownValue(item.breakdown, k)),
        1, first.has('seen') ? 1 : 0, first.has('profile_open') ? 1 : 0,
        ...LABEL_PRIORITY.map((e) => (server.has(e) ? 1 : 0)), label,
      ],
    });
  }

  rows.sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0));
  const csv = [DATASET_COLUMNS.join(','), ...rows.map((r) => r.cells.map(csvCell).join(','))].join('\n') + '\n';
  return {
    csv,
    manifest: {
      dataset: 'love-matching', version: options.version, period: { from: options.from, to: options.to },
      columns: DATASET_COLUMNS, rows: rows.length, exclusions,
      label: { source: 'server_events', priority: LABEL_PRIORITY },
      pseudonymisation: 'hmac-sha256, sel propre à la version',
      sha256: createHash('sha256').update(csv).digest('hex'),
    },
  };
}
