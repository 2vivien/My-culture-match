/**
 * #350-d — Export du jeu de données Love (lecture seule).
 *
 *   LOVE_DATASET_SECRET=... npm run dataset:love -- --version 1 --from 2027-01-01 --to 2027-03-31 [--out ./datasets]
 *
 * Période [from, to] incluse, en UTC. Écrit love-v<version>-<from>-<to>.csv et le manifest.json
 * (lignes, exclusions par motif, colonnes, sha256 du CSV). Aucun appel au provider ni au moteur ;
 * relancer avec les mêmes données et la même version redonne exactement le même fichier.
 * La config du backend est chargée : exporter aussi DATABASE_URL (et les variables de `.env.ci`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildLoveDataset, versionSalt } from '../src/modules/love/love.dataset';
import { loadLoveDatasetInputs } from '../src/modules/love/love.dataset.repository';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { version: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, out: { type: 'string', default: './datasets' } } });
  const version = Number(values.version);
  if (!Number.isInteger(version) || version < 1) throw new Error('--version entier ≥ 1 requis');
  if (!values.from || !DAY.test(values.from) || !values.to || !DAY.test(values.to)) throw new Error('--from et --to au format AAAA-MM-JJ requis');
  const from = new Date(`${values.from}T00:00:00.000Z`);
  const to = new Date(new Date(`${values.to}T00:00:00.000Z`).getTime() + 86_400_000);
  if (!(from < to)) throw new Error('--from doit précéder --to');
  const salt = versionSalt(process.env.LOVE_DATASET_SECRET ?? '', version);

  const inputs = await loadLoveDatasetInputs(from, to);
  const { csv, manifest } = buildLoveDataset(inputs, { version, from: values.from, to: values.to, salt });
  const dir = resolve(values.out!);
  mkdirSync(dir, { recursive: true });
  const base = `love-v${version}-${values.from}-${values.to}`;
  writeFileSync(join(dir, `${base}.csv`), csv);
  writeFileSync(join(dir, `${base}.manifest.json`), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`${manifest.rows} lignes → ${join(dir, `${base}.csv`)} (sha256 ${manifest.sha256})`);
  console.log('Exclusions :', manifest.exclusions);
}

main().then(() => process.exit(0), (err: unknown) => { console.error(err instanceof Error ? err.message : err); process.exit(1); });
