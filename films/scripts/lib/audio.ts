import {execFileSync, spawnSync} from 'node:child_process';

/** Exact length of an audio file in seconds, from ffprobe. */
export const audioSeconds = (file: string) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

/** EBU R128 loudness of a file: integrated LUFS and true peak dBTP (ffmpeg's ebur128 filter). */
export const loudness = (file: string) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], {encoding: 'utf8'});
  const summary = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]);
  const peak = Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1] ?? NaN);
  if (!Number.isFinite(lufs)) throw new Error(`Could not measure loudness of ${file}`);
  return {lufs, peak};
};

/** Seconds of near-silence (below -45 dB) at the start of a file, e.g. a music bed that opens late. */
export const leadSilence = (file: string) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'silencedetect=n=-45dB:d=0.1', '-f', 'null', '-'], {encoding: 'utf8'});
  const start = /silence_start: (-?[\d.]+)/.exec(r.stderr);
  const end = /silence_end: ([\d.]+)/.exec(r.stderr);
  return start && Number(start[1]) <= 0.05 && end ? Math.max(0, Number(end[1]) - 0.05) : 0;
};
