/**
 * The ground of the invented landing place, in metres above the water. x is east and z is south, with the sea in the west.
 * No survey is used, because the chronicles' landing place has not been found. Nothing here is a real coast.
 */
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The same line is written in the water's shader, for the foam. */
export const coast = (z: number) => 2.4 * Math.sin(z * 0.05 + 0.6) + 1.2 * Math.sin(z * 0.13);
/** Metres from the edge of the sea, less than 0 in the water. */
export const inland = (x: number, z: number) => x - coast(z);
export const streamAt = (x: number) => -20 - 0.12 * x + 3 * Math.sin(x * 0.09);
export const inStream = (x: number, z: number) => Math.abs(z - streamAt(x));

function dry(x: number, z: number) {
  const d = inland(x, z);
  let h = d < 0 ? Math.max(-9, d * 0.12) : 1.5 * smooth(0, 22, d) + d * 0.012;
  h += (Math.sin(x * 0.31 + z * 0.17) + Math.sin(z * 0.27 - x * 0.19)) * 0.13 * smooth(8, 26, d);
  return h + (17 + 8 * Math.sin(z * 0.013 + 1) + 5 * Math.sin(x * 0.021 + z * 0.03)) * smooth(82, 270, d);
}
export function landHeight(x: number, z: number) {
  const cut = (1 - smooth(1.1, 3.4, inStream(x, z))) * smooth(-6, 6, x);
  return dry(x, z) - 0.62 * cut;
}
/** The water of the stream, a little below its banks. */
export const streamLevel = (x: number) => Math.max(0.02, dry(x, streamAt(x)) - 0.3);
/** Too deep to walk in. The stream can be waded. */
export const tooDeep = (x: number, z: number) => inland(x, z) < 2 && landHeight(x, z) < -0.28;
