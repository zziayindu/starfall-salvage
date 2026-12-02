// Starfall Salvage — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output and
// writes /output/dossier.json with the vendored make.fun library, exactly
// as the kit's starter does. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice and both runs must write the same bytes.
// It never deletes the output directory itself: the grader's /output is a
// mount point whose parent is not writable, so only its entries are
// cleared (old copies are chmod'ed writable first, cpSync keeps 0444).

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear the entries inside the output directory, never the directory.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  const path = join(out, entry);
  try {
    chmodSync(path, 0o755);
  } catch {
    // Best effort: a file that cannot be chmod'ed is still removed below.
  }
  rmSync(path, { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const line of refusalLines(out)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// Every refusal buildDossier could make of the copied tree, one line each:
// a cap with the path over it, or another rule a file breaks. It reads
// only directory listings and each screenshot's first 8 bytes.
function refusalLines(dir: string): string[] {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    let listing;
    try {
      listing = readdirSync(path, { withFileTypes: true });
    } catch {
      lines.push(`dossier: ${rel} cannot be read`);
      return;
    }
    for (const e of listing) {
      const child = join(path, e.name);
      const childRel = rel === '' ? e.name : `${rel}/${e.name}`;
      entries++;
      if (Buffer.byteLength(childRel) > GAME_PATH_MAX_BYTES) {
        lines.push(`dossier cap: game/${childRel} is a path over ${GAME_PATH_MAX_BYTES} bytes`);
      }
      const st = lstatSync(child);
      if (st.isDirectory()) walk(child, childRel);
      else if (st.isFile()) bytes += st.size;
      else lines.push(`dossier: game/${childRel} is a symbolic link or special file`);
    }
  };
  if (!existsSync(gameDir)) lines.push('dossier: game/ is missing');
  else walk(gameDir, '');
  if (entries > 993) lines.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) lines.push(`dossier cap: game/ files come to ${bytes} bytes (max 50331648)`);
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath)) lines.push('dossier: game/index.html is missing');
  else if (lstatSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
    lines.push(`dossier cap: game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) {
      lines.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        lines.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
      }
      if (lstatSync(path).size > Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES)) {
        lines.push(`dossier cap: screenshots/${name} is over 256 KiB`);
      }
    }
  }
  if (lines.length === 0) lines.push('dossier: (no local refusal found; see buildDossier above)');
  return lines;
}
