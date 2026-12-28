/**
 * The ground of the invented shore, in metres above the water. x is east and z is south, with the sea in the west.
 * No survey is used, because the chronicles' landing place has not been found. Nothing here is a real coast.
 */
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const pond = { x: 45, z: -16, r: 5.4, level: 1.16 };
export const lagoon = { x: 32, z: 43, rx: 21, rz: 9 };
export const hall = { x: 26, z: 5, r: 5 };
export const ship = { x: 1.2, z: -9 };

const coast = (z: number) => 2.2 * Math.sin(z * 0.05 + 0.6) + 1.1 * Math.sin(z * 0.13);
/** Metres from the edge of the sea, less than 0 in the water. */
export const inland = (x: number, z: number) => x - coast(z);
/** 1 is the bank. */
export const inPond = (x: number, z: number) => Math.hypot(x - pond.x, z - pond.z) / pond.r;
export const inLagoon = (x: number, z: number) => Math.hypot((x - lagoon.x) / lagoon.rx, (z - lagoon.z) / lagoon.rz);

export function shoreHeight(x: number, z: number) {
  const d = inland(x, z);
  let h = d < 0 ? Math.max(-3, d * 0.11) : 1.3 * smooth(-2, 17, d) + Math.max(0, d) * 0.006 - 1.3 * smooth(-2, 17, 0) * (1 - smooth(0, 4, d));
  h += (Math.sin(x * 0.41 + z * 0.17) + Math.sin(z * 0.37 - x * 0.23)) * 0.07 * smooth(6, 18, d);
  h += (11 + 7 * Math.sin(z * 0.013 + 1) + 4 * Math.sin(x * 0.021 + z * 0.03)) * smooth(75, 260, d);
  const level = 1 - smooth(hall.r, hall.r + 4, Math.hypot(x - hall.x, z - hall.z));
  h += (1.42 - h) * level;
  h += (-0.85 - h) * (1 - smooth(0.72, 1.3, inLagoon(x, z)));
  h += (pond.level - 0.8 - h) * (1 - smooth(0.5, 1.25, inPond(x, z)));
  return h;
}
/** Too deep to walk in. */
export const tooDeep = (x: number, z: number) => shoreHeight(x, z) < (inPond(x, z) < 1.25 ? pond.level : 0) - 0.2;
