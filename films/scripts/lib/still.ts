/**
 * Stretches where the picture barely changes. `diffs[i]` is the mean absolute difference (0-255) between
 * sampled frame i and i-1, sampled at `fps`. Returns the runs of at least `minSeconds` below `threshold`.
 */
export const stillRuns = (diffs: number[], fps: number, threshold: number, minSeconds = 3) => {
  const runs: {from: number; seconds: number}[] = [];
  let start = -1;
  const close = (end: number) => {
    if (start >= 0 && (end - start) / fps >= minSeconds) runs.push({from: start / fps, seconds: (end - start) / fps});
    start = -1;
  };
  diffs.forEach((d, i) => {
    if (d < threshold) {
      if (start < 0) start = i;
    } else close(i);
  });
  close(diffs.length);
  return runs;
};
