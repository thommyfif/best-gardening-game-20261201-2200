// Wedding Garden — entrypoint: hand the game in.
// Copies game/ and screenshots/ from this repository to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts, as the kit requires.
// Standard library only; no network; deterministic output.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src)) {
    const from = join(src, entry);
    const to = join(dest, entry);
    const st = statSync(from);
    if (st.isDirectory()) {
      copyTree(from, to);
    } else if (st.isFile()) {
      cpSync(from, to);
    }
  }
}

function main() {
  mkdirSync(outDir, { recursive: true });
  for (const entry of readdirSync(outDir)) rmSync(join(outDir, entry), { recursive: true, force: true });

  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/ is missing from the repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing from the repository');

  copyTree(gameDir, join(outDir, 'game'));
  copyTree(shotsDir, join(outDir, 'screenshots'));

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const dossierText = readFileSync(join(outDir, 'dossier.json'), 'utf8');
  const parsed = JSON.parse(dossierText);
  const gameFiles = readdirSync(join(outDir, 'game'), { recursive: true }).length;
  const shotFiles = readdirSync(join(outDir, 'screenshots'));
  console.log('wedding-garden: dossier schema ' + (parsed.schema || 'unknown'));
  console.log('wedding-garden: dossier text bytes ' + (parsed.text ? parsed.text.length : 'n/a'));
  console.log('wedding-garden: dossier bytes ' + dossier.length);
}

main();
