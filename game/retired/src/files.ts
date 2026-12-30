import type { RegionId } from "./types";

/** Sizes of every asset, filled in when the game is built. */
declare const __ASSETS__: Record<string, number>;
const regions: Record<RegionId, string[]> = {
  archive: ["archive.glb", "explorer.glb", "guide.glb"],
  shore: ["shore.glb", "forest.glb", "explorer.glb", "guide.glb", "follower.glb", "vijaya.glb", "kuvanna.glb", "ground_color.webp", "ground_normal.webp"],
  "fa-hien-lena": ["shelter.glb", "forest.glb", "dig.glb", "explorer.glb", "guide.glb", "ground_color.webp", "ground_normal.webp", "terrain.bin", "terrain.json"],
};
export function regionFiles(region: RegionId): [string, number][] {
  return regions[region].map((f) => {
    if (!(f in __ASSETS__)) throw new Error(`Missing asset "${f}"`);
    return [f, __ASSETS__[f]];
  });
}
export const regionBytes = (region: RegionId) => regionFiles(region).reduce((a, [, size]) => a + size, 0);
