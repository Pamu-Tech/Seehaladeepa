import type * as THREE from "three";
import { Archive } from "./archive";
import { Forest } from "./forest";
import type { Assets, Region } from "./region";
import { Shore } from "./shore";
import type { MissionFile, RegionId } from "./types";

type Place = { make: new (renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) => Region; background: string | null; /** How near the player must be to act, in metres. */ reach: number };
export const places: Record<RegionId, Place> = {
  archive: { make: Archive, background: null, reach: 2 },
  "fa-hien-lena": { make: Forest, background: "forest.m4a", reach: 3 },
  shore: { make: Shore, background: "sea.m4a", reach: 3 },
};
