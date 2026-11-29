// npm run voice -- <film>: narration for every line, with word timings, cached by content hash.
// Writes public/films/<film>/voice/<line>-<hash>.mp3 (+ .json alignment) and voice.json for the timeline.
// With take 'single' the whole narration is one request (voice/take-<hash>.mp3), cut into lines at the
// midpoint of the pause between them, so the read flows from line to line.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import type {FilmScript, VoiceData, WordTiming} from '../src/kit/script';
import {alignmentToWords, captionWords, ttsText} from '../src/kit/words';
import {audioSeconds, loudness} from './lib/audio';
import {PUBLIC, cacheKey, filmDir, loadFilm, post, run, writeAtomic} from './lib/eleven';

type Alignment = {characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[]};

/** One TTS request with timestamps, cached: returns the mp3 path and its character alignment. */
const speak = async (script: FilmScript, text: string, name: string): Promise<{mp3: string; alignment: Alignment}> => {
  const {voiceId, model, settings} = script.voice;
  const key = cacheKey({text, voiceId, model, settings: settings ?? {}});
  const mp3 = join(filmDir(script.id), 'voice', `${name}-${key}.mp3`);
  const meta = mp3.replace(/\.mp3$/, '.json');
  if (existsSync(mp3) && existsSync(meta)) {
    console.log(`${name}: cached`);
    return {mp3, alignment: JSON.parse(readFileSync(meta, 'utf8'))};
  }
  const res = await post(`/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
    text,
    model_id: model,
    ...(settings ? {voice_settings: settings} : {}),
  });
  const body = (await res.json()) as {audio_base64: string; alignment: Alignment};
  writeAtomic(meta, JSON.stringify(body.alignment));
  writeAtomic(mp3, Buffer.from(body.audio_base64, 'base64'));
  console.log(`${name}: generated (${text.length} chars)`);
  return {mp3, alignment: body.alignment};
};

const checkWords = (id: string, words: WordTiming[], shown: string[]) => {
  if (words.length !== shown.length) {
    throw new Error(`${id}: the voice says ${words.length} words but captions show ${shown.length}.\n  spoken: ${words.map((w) => w.text).join(' ')}\n  shown:  ${shown.join(' ')}`);
  }
};

const perLine = async (script: FilmScript): Promise<VoiceData> => {
  const out: VoiceData = {};
  for (const line of script.lines) {
    const {mp3, alignment} = await speak(script, ttsText(line.text, script.aliases), line.id);
    const words = alignmentToWords(alignment.characters, alignment.character_start_times_seconds, alignment.character_end_times_seconds);
    checkWords(line.id, words, captionWords(line.text));
    out[line.id] = {file: relative(PUBLIC, mp3), duration: audioSeconds(mp3), lufs: loudness(mp3).lufs, words};
  }
  return out;
};

const singleTake = async (script: FilmScript): Promise<VoiceData> => {
  const text = script.lines.map((l) => ttsText(l.text, script.aliases)).join(' ');
  const {mp3, alignment} = await speak(script, text, 'take');
  const all = alignmentToWords(alignment.characters, alignment.character_start_times_seconds, alignment.character_end_times_seconds);
  const counts = script.lines.map((l) => captionWords(l.text).length);
  checkWords('take', all, script.lines.flatMap((l) => captionWords(l.text)));
  // split the words by line, and cut the audio at the middle of the pause between lines
  const groups: WordTiming[][] = [];
  let k = 0;
  for (const n of counts) {
    groups.push(all.slice(k, k + n));
    k += n;
  }
  const total = audioSeconds(mp3);
  const cuts = [0, ...groups.slice(1).map((g, i) => (groups[i][groups[i].length - 1].end + g[0].start) / 2), total];
  const key = mp3.match(/take-(\w+)\.mp3$/)![1];
  const out: VoiceData = {};
  script.lines.forEach((line, i) => {
    const seg = join(filmDir(script.id), 'voice', `${line.id}-take-${key}.mp3`);
    if (!existsSync(seg)) {
      const tmp = seg.replace(/\.mp3$/, '.tmp.mp3');
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp3, '-ss', cuts[i].toFixed(3), '-to', cuts[i + 1].toFixed(3), '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', tmp]);
      execFileSync('mv', [tmp, seg]);
    }
    const words = groups[i].map((w) => ({text: w.text, start: w.start - cuts[i], end: w.end - cuts[i]}));
    out[line.id] = {file: relative(PUBLIC, seg), duration: audioSeconds(seg), lufs: loudness(seg).lufs, words};
  });
  return out;
};

run(async () => {
  const script = await loadFilm(process.argv[2]);
  const out = script.take === 'single' ? await singleTake(script) : await perLine(script);
  writeAtomic(join(filmDir(script.id), 'voice.json'), JSON.stringify(out, null, 1));
  const total = Object.values(out).reduce((s, l) => s + l.duration, 0);
  console.log(`voice.json: ${script.lines.length} lines, ${total.toFixed(1)} s of narration`);
});
