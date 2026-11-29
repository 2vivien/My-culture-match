// Vérifie les liens locaux des fichiers Markdown du dépôt.
// Usage : npm run docs:check  (depuis la racine)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(process.cwd());
const skipped = new Set(['node_modules', '.git', '.claude', 'dist', 'build', 'coverage']);
const docs = [];

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skipped.has(entry.name) || entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) docs.push(path);
  }
}

walk(root);

const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g;
const broken = [];

for (const file of docs) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(linkPattern)) {
    let target = match[1].trim().replace(/^<|>$/g, '');
    if (/^(https?:|mailto:|#)/i.test(target)) continue;
    target = target.split('#')[0];
    if (!target) continue;
    try {
      target = decodeURIComponent(target);
    } catch {
      // on garde la c telle quelle si l'échappement est invalide
    }
    if (!target) continue;

    const candidates = [
      resolve(dirname(file), target),
      resolve(root, target),
      resolve(root, 'backend', target),
      resolve(root, 'myculturematch-web', target),
    ];
    if (!candidates.some((candidate) => existsSync(candidate))) {
      const line = text.slice(0, match.index).split('\n').length;
      broken.push(`${relative(root, file)}:${line} → ${match[1]}`);
    }
  }
}

if (broken.length > 0) {
  console.error(`${broken.length} lien(s) local(aux) cassé(s) :`);
  for (const item of broken) console.error(`  ${item}`);
  process.exit(1);
}

console.log(`${docs.length} document(s) Markdown vérifié(s), aucun lien local cassé.`);
