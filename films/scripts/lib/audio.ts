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
