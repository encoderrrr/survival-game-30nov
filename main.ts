// Emberwood — the hand-in program for the best-survival-game bounty.
//
// It takes this repository's game/ and screenshots/ and hands them to the
// grader: both directories are copied into the output directory and
// /output/dossier.json is written with the kit's vendored library, the
// summary the judge reads. It runs on Node 22 with the standard library
// only, takes no arguments, and needs no network: outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// When the dossier library refuses the entry (a file over a cap, a missing
// screenshot, a bad name), this program prints every refusal it can find
// and exits 1, so the problem is fixed here instead of at grading time.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync, openSync, readSync, closeSync } from 'node:fs';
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

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit documents them: the dossier's source
// text is capped at 160 KiB, screenshots at four files of 256 KiB each, and
// game/ at 993 entries and 48 MiB in all. The output as a whole shares the
// platform's 1,000-entry / 64 MiB cap, so game/ leaves room for the rest.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function complain(lines: string[]): void {
  for (const line of lines) console.error(line);
}

function preflight(root: string): string[] {
  // Before anything is copied, look for the problems the dossier library
  // would stop at, so the report names all of them at once.
  const problems: string[] = [];
  const gameDir = join(root, 'game');
  if (!existsSync(gameDir)) problems.push('game/ is missing from the repository');
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir)) problems.push('screenshots/ is missing from the repository');
  return problems;
}

const early = preflight(repoRoot);
if (early.length > 0) {
  complain(['main.ts: the entry is not ready to hand in:', ...early.map((p) => `  ${p}`)]);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const shots = readdirSync(join(outputDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(`Emberwood handed in: dossier.json (${pretty(dossier.length)} bytes), game/ and ${shots.length} screenshot${shots.length === 1 ? '' : 's'} (${shots.join(', ')})`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  complain(explainRefusal(outputDir, err));
  process.exitCode = 1;
}

// ---- refusal reporting: every reason buildDossier would refuse, listed ----

function pretty(n: number): string {
  return n.toLocaleString('en-US');
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

type ScannedFile = { path: string; bytes: number };
type Scan = { files: ScannedFile[]; entries: number; problems: string[] };

/** Walk a directory tree and collect (relative path, size) for every file. */
function scanTree(root: string): Scan {
  const files: ScannedFile[] = [];
  const problems: string[] = [];
  let entries = 0;
  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${rel === '' ? 'game/' : `game/${rel}/`} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: game/${path} is a path of ${pretty(Buffer.byteLength(path))} bytes (max ${pretty(GAME_PATH_MAX_BYTES)})`);
      }
      entries += 1;
      const st = lstatSync(join(root, path));
      if (st.isDirectory()) pending.push(path);
      else if (st.isFile()) files.push({ path, bytes: st.size });
      else problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
  return { files, entries, problems };
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function looksLikeImage(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  return head.equals(PNG_MAGIC) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

function explainRefusal(dir: string, err: Error): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDirectory(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const { files, entries, problems } = scanTree(gameDir);
    found.push(...problems);
    if (entries > caps.game_max_files) {
      found.push(`dossier cap: game/ has ${pretty(entries)} files and directories (max ${pretty(caps.game_max_files)})`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > caps.game_max_bytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.path} (${pretty(f.bytes)} bytes)`);
      found.push(`dossier cap: game/'s files come to ${pretty(total)} bytes (max ${pretty(caps.game_max_bytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (index === undefined) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${pretty(index.bytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let shots: string[] = [];
    try {
      shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      found.push('dossier: screenshots/ cannot be read');
    }
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${pretty(shots.length)} files (max ${pretty(maxShots)}): ${shots.join(', ')}`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${pretty(bytes)} bytes (max ${pretty(maxShotBytes)})`);
      if (!looksLikeImage(path)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }

  if (found.length === 0) return [`main.ts: no dossier.json written: ${err.message}`];
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ];
}
