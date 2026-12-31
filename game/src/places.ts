import type * as THREE from "three";
import { City } from "./city";
import { Forest } from "./forest";
import { Kingdom } from "./kingdom";
import { Landing } from "./landing";
import { Library } from "./library";
import type { Assets, Region } from "./region";
import type { MissionFile, RegionId } from "./types";

export const places: Record<RegionId, new (renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) => Region> = { library: Library, landing: Landing, forest: Forest, city: City, kingdom: Kingdom };
