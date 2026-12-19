// Génère le site Docusaurus si son build statique est absent (predev / prebuild du web).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entry = resolve(root, 'docs-public/build/index.html');

if (!existsSync(entry)) {
  console.log('[docs] build statique absent, génération du site...');
  execFileSync('npm', ['run', 'build', '--prefix', 'docs-public'], { cwd: root, stdio: 'inherit' });
}
