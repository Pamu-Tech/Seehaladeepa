import type { TerrainFile } from "./types";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Ground height in metres, with the shelter floor at 0. x is east and z is south.
 * The survey grid is about 30 m and cannot show a cliff, so two things are added by hand:
 * a level floor in and in front of the shelter, and a ridge behind it.
 */
export function makeHeight(file: TerrainFile, grid: Uint16Array) {
  const n = file.points;
  const cell = file.sizeMetres / (n - 1);
  const range = file.maxHeight - file.minHeight;
  const at = (c: number, r: number) => file.minHeight + (grid[r * n + c] / 65535) * range;
  const survey = (x: number, z: number) => {
    const fx = Math.min(n - 1.001, Math.max(0, (x + file.sizeMetres / 2) / cell));
    const fz = Math.min(n - 1.001, Math.max(0, (z + file.sizeMetres / 2) / cell));
    const c = Math.floor(fx);
    const r = Math.floor(fz);
    const u = fx - c;
    const v = fz - r;
    return (at(c, r) * (1 - u) + at(c + 1, r) * u) * (1 - v) + (at(c, r + 1) * (1 - u) + at(c + 1, r + 1) * u) * v;
  };
  const floor = survey(0, 0);
  const height = (x: number, z: number) => {
    const real = survey(x, z) - floor;
    const away = Math.hypot(Math.max(0, Math.abs(x - 8) - 22), Math.max(0, Math.abs(z) - 24));
    const level = 1 - smooth(0, 46, away);
    const ridge = 34 * smooth(-13, -27, x) * (1 - smooth(26, 62, Math.abs(z))) * smooth(-150, -40, x);
    const bumps = (Math.sin(x * 0.61 + z * 0.23) + Math.sin(z * 0.53 - x * 0.31)) * 0.09 * smooth(12, 26, x);
    return real * (1 - level) + ridge + bumps;
  };
  return { height, survey, floor };
}
