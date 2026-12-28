/** The value that `share` of the samples stay at or under. */
export function percentile(samples: number[], share: number): number {
  if (!samples.length) return NaN;
  const s = [...samples].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(share * s.length) - 1))];
}
export function summary(frames: number[]) {
  const total = frames.reduce((a, b) => a + b, 0);
  const r = (v: number) => Math.round(v * 100) / 100;
  return { frames: frames.length, averageFps: r((1000 * frames.length) / total), medianMs: r(percentile(frames, 0.5)), p95Ms: r(percentile(frames, 0.95)), p99Ms: r(percentile(frames, 0.99)), worstMs: r(Math.max(...frames)) };
}
