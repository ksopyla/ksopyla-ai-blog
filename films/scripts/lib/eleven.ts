// Shared plumbing for the ElevenLabs scripts: the key, requests, a content-hash cache and atomic writes.
// Generated audio is paid for, so every clip is named by a hash of everything that shapes it and is
// never requested twice. The key is read from the repo's .env and never printed.
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {FilmScript} from '../../src/kit/script';

export const PROMO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const PUBLIC = join(PROMO, 'public');
const API = 'https://api.elevenlabs.io';

export class ElevenError extends Error {
  constructor(public status: number, message: string) {
    super(`ElevenLabs ${status}: ${message}`);
  }
}

const stable = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, stable(x)])) : v;

/** Short content hash of everything that shapes a clip. */
export const cacheKey = (parts: unknown) => createHash('sha256').update(JSON.stringify(stable(parts))).digest('hex').slice(0, 12);

/** Write via a temp file and rename, so a failed run never leaves a half file that looks cached. */
export const writeAtomic = (file: string, data: Buffer | string) => {
  mkdirSync(dirname(file), {recursive: true});
  const tmp = `${file}.tmp-${process.pid}`;
  try {
    writeFileSync(tmp, data);
    renameSync(tmp, file);
  } catch (e) {
    rmSync(tmp, {force: true});
    throw e;
  }
};

const apiKey = () => {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  const env = join(PROMO, '..', '.env');
  const line = existsSync(env) ? readFileSync(env, 'utf8').split('\n').find((l) => l.startsWith('ELEVENLABS_API_KEY=')) : undefined;
  if (!line) throw new Error('ELEVENLABS_API_KEY is not set and not in the repo .env');
  return line.slice('ELEVENLABS_API_KEY='.length).trim().replace(/^["']|["']$/g, '');
};

/** POST JSON to ElevenLabs; throws ElevenError with the status and message on anything but 2xx. */
export const post = async (path: string, body: object): Promise<Response> => {
  const res = await fetch(`${API}${path}`, {method: 'POST', headers: {'xi-api-key': apiKey(), 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      const d = JSON.parse(text).detail;
      message = typeof d === 'string' ? d : d?.message ?? text;
    } catch {}
    throw new ElevenError(res.status, message);
  }
  return res;
};

export const filmDir = (film: string) => join(PUBLIC, 'films', film);

export const loadFilm = async (film: string | undefined): Promise<FilmScript> => {
  if (!film) throw new Error('usage: npm run <voice|sfx|music> -- <film id>, e.g. 01-claude-forgets');
  const mod = await import(join(PROMO, 'src/films', film, 'script.ts'));
  return mod.script as FilmScript;
};

export const readJson = <T>(file: string, fallback: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : fallback);

/** Run a script's main, printing ElevenLabs errors plainly and exiting non-zero. */
export const run = (main: () => Promise<void>) =>
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
