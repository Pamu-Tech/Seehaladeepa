import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
/** File sizes, for a true progress bar. */
const assets = Object.fromEntries(readdirSync(at("./public/assets/")).map((f) => [f, statSync(at("./public/assets/") + f).size]));
assets["map.json"] = statSync(at("./public/data/map.json")).size; // The table map in the history room
const missions = JSON.parse(readFileSync(at("./public/data/missions.json"), "utf8")); // from scripts/build-content.mjs

// Relative addresses, so the build runs under any path. The 3D code is a separate file and loads only on "Enter".
export default defineConfig({ base: "./", define: { __ASSETS__: JSON.stringify(assets), __MISSIONS__: JSON.stringify(missions) }, build: { target: "es2022", chunkSizeWarningLimit: 900 } });
