import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { basePath } from "./site";

/** Where each chapter begins in 3D. The game itself sends a new player to its history room first. */
const missions: Record<string, string> = { "vijaya-kuveni": "vijaya-1" };

/** Addresses of the 3D missions, or nothing when the game was not added before the build (see scripts/add-game.mjs). */
export function playLinks(): Record<string, string> {
  if (!existsSync(join(process.cwd(), "public/play/index.html"))) return {};
  return Object.fromEntries(Object.entries(missions).map(([chapter, id]) => [chapter, `${basePath}/play/index.html?mission=${id}`]));
}
