import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { basePath } from "./site";

/** The 3D mission for each chapter. The archive tutorial has no chapter of its own. */
const missions: Record<string, string> = { archive: "archive-tutorial", "forgotten-island": "fa-hien-lena", "vijaya-kuveni": "vijaya" };

/** Addresses of the 3D missions, or nothing when the game was not added before the build (see scripts/add-game.mjs). */
export function playLinks(): Record<string, string> {
  if (!existsSync(join(process.cwd(), "public/play/index.html"))) return {};
  return Object.fromEntries(Object.entries(missions).map(([chapter, id]) => [chapter, `${basePath}/play/index.html?mission=${id}`]));
}
