/** Where the player faces (yaw) and how far the camera tilts (pitch), in radians. No 3D code, so the front page and the tests can use it. */
export const sensitivityRange = { min: 0.2, max: 3, step: 0.1, usual: 1 };
export const tilt = { min: -0.35, max: 0.95 };
/** Radians for each pixel the mouse moves, at sensitivity 1. */
const PER_PIXEL = 0.0022;
/** Short enough not to be felt. It only takes the steps out of coarse mouse movement. */
const SMOOTH_SECONDS = 0.018;

export function cleanSensitivity(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return sensitivityRange.usual;
  return Math.round(Math.min(sensitivityRange.max, Math.max(sensitivityRange.min, v)) * 10) / 10;
}

/** Some browsers report one huge movement just after they capture the mouse. */
export const isCaptureJump = (dx: number, dy: number, msSinceCapture: number) => msSinceCapture < 200 && Math.hypot(dx, dy) > 60;

export class Look {
  yaw = 0;
  pitch = 0.12;
  private wantYaw = 0;
  private wantPitch = 0.12;

  face(yaw: number) { this.yaw = this.wantYaw = yaw; }
  /** Turns by the distance the mouse moved, whatever the frame rate. Returns how far it turns sideways. */
  mouse(dx: number, dy: number, sensitivity: number, invert: boolean) {
    const turn = dx * PER_PIXEL * sensitivity;
    this.wantYaw -= turn;
    this.wantPitch = Math.min(tilt.max, Math.max(tilt.min, this.wantPitch + dy * PER_PIXEL * sensitivity * (invert ? -1 : 1)));
    return Math.abs(turn);
  }
  /** For the keyboard, which turns by time. */
  turn(radians: number) { this.wantYaw += radians; }
  update(dt: number) {
    const share = 1 - Math.exp(-dt / SMOOTH_SECONDS);
    this.yaw += (this.wantYaw - this.yaw) * share;
    this.pitch += (this.wantPitch - this.pitch) * share;
  }
  /** Drops any movement that is still on its way. */
  stop() { this.wantYaw = this.yaw; this.wantPitch = this.pitch; }
}
