import type { RegionId } from "./types";

/** Sizes of every asset, filled in when the game is built. */
declare const __ASSETS__: Record<string, number>;
const regions: Record<RegionId, string[]> = {
  library: ["map.json", "library.glb", "guide.glb", "visitor.glb", "moves_m.glb", "moves_f.glb", "ship.glb"],
  landing: ["ship.glb", "nature.glb", "camp.glb", "animals.glb", "vijaya.glb", "holyman.glb", "follower1.glb", "follower2.glb", "follower3.glb", "follower4.glb", "follower5.glb", "moves_m.glb"],
  forest: ["nature.glb", "camp.glb", "animals.glb", "props.glb", "cave.glb", "vijaya.glb", "kuveni.glb", "follower1.glb", "follower2.glb", "follower3.glb", "follower4.glb", "follower5.glb", "moves_m.glb", "moves_f.glb"],
  city: ["nature.glb", "camp.glb", "props.glb", "town.glb", "vijaya.glb", "kuveni.glb", "follower1.glb", "follower4.glb", "follower5.glb", "yakkha1.glb", "yakkha2.glb", "yakkha3.glb", "moves_m.glb", "moves_f.glb"],
  kingdom: ["map.json", "nature.glb", "camp.glb", "animals.glb", "props.glb", "town.glb", "vijaya.glb", "vijaya_old.glb", "kuveni.glb", "son.glb", "daughter.glb", "queen.glb", "upatissa.glb", "messenger.glb", "follower1.glb", "follower2.glb", "follower3.glb", "follower4.glb", "follower5.glb", "moves_m.glb", "moves_f.glb"],
};
export function regionFiles(region: RegionId): [string, number][] {
  return regions[region].map((f) => {
    if (!(f in __ASSETS__)) throw new Error(`Missing asset "${f}"`);
    return [f, __ASSETS__[f]];
  });
}
export const regionBytes = (region: RegionId) => regionFiles(region).reduce((a, [, size]) => a + size, 0);
