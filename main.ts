// Sunset Strikers — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes the dossier buildDossier derives from them, so the
// entry the grader sees is byte for byte what this repository holds.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
//
// The hand-in is strict about its own inputs and outputs. The output
// directory is validated before anything is deleted: an empty or relative
// MAKEFUN_OUTPUT_DIR must never redirect the wipe into the working
// directory, and the repository itself (or the filesystem root) is never
// the target. The inputs are checked before the old output is removed, so
// a broken checkout cannot destroy a good previous hand-in. And the
// dossier is re-read and parsed after it is written, so a silent partial
// copy cannot pass as a finished entry.

import { buildDossier, DOSSIER_SCHEMA } from './vendor/makefun-game.ts';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message: string): never {
  throw new Error(`hand-in refused: ${message}`);
}

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

const isDirectory = (path: string): boolean => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

/** The output directory, checked before the destructive wipe runs. */
function resolveOutDir(): string {
  const raw = outDir.trim();
  if (raw === '') {
    fail('MAKEFUN_OUTPUT_DIR is empty (an empty value would make the hand-in write into the working directory instead of /output)');
  }
  if (!isAbsolute(raw)) {
    fail(`output directory ${JSON.stringify(raw)} is not absolute`);
  }
  const dir = resolve(raw);
  if (dir === '/') {
    fail('output directory must not be the filesystem root');
  }
  if (dir === repoRoot || dir.startsWith(`${repoRoot}/`)) {
    fail(`output directory ${JSON.stringify(dir)} is inside the repository`);
  }
  return dir;
}

/** The inputs, checked before the old output is removed. */
function preflight(): void {
  if (!isFile(join(repoRoot, 'game', 'index.html'))) {
    fail('game/index.html is missing: a game is a directory of static files, its index.html at its root');
  }
  const shotsDir = join(repoRoot, 'screenshots');
  if (!isDirectory(shotsDir)) {
    fail('screenshots/ is missing: an entry hands in 3 or 4 renders of its game');
  }
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
  if (shots.length === 0) {
    fail('screenshots/ holds no image: the first is the cover');
  }
}

/** The written dossier, re-read and checked before the hand-in reports success. */
function verifyDossier(dir: string): void {
  const path = join(dir, 'dossier.json');
  if (!isFile(path)) {
    fail('dossier.json was not written');
  }
  if (!isFile(join(dir, 'game', 'index.html'))) {
    fail('game/index.html was not copied into the output');
  }
  let doc: unknown;
  try {
    doc = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    fail(`dossier.json is not valid JSON (${(err as Error).message})`);
  }
  if (typeof doc !== 'object' || doc === null) {
    fail('dossier.json holds no object');
  }
  const { schema, text, images } = doc as { schema?: unknown; text?: unknown; images?: unknown };
  if (schema !== DOSSIER_SCHEMA) {
    fail(`dossier.json schema is ${JSON.stringify(schema)}, not ${JSON.stringify(DOSSIER_SCHEMA)}`);
  }
  if (typeof text !== 'string' || text.length === 0) {
    fail('dossier.json holds no text');
  }
  if (!Array.isArray(images) || images.length === 0) {
    fail('dossier.json holds no images');
  }
}

function handIn(): void {
  const target = resolveOutDir();
  preflight();

  rmSync(target, { recursive: true, force: true });
  mkdirSync(join(target, 'game'), { recursive: true });
  mkdirSync(join(target, 'screenshots'), { recursive: true });

  cpSync(join(repoRoot, 'game'), join(target, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(target, 'screenshots'), { recursive: true });

  const dossier = buildDossier(target, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(target, 'dossier.json'), dossier);
  verifyDossier(target);
}

handIn();
