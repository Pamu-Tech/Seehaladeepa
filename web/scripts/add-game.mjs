// Builds the 3D game and puts it in public/play/, so the website serves it at /play/. Run it before `npm run build`.
// The website also builds without it. Then it simply shows no 3D links.
import { execSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const game = fileURLToPath(new URL("../../game/", import.meta.url));
const play = fileURLToPath(new URL("../public/play/", import.meta.url));
if (!existsSync(`${game}node_modules`)) execSync("npm ci", { cwd: game, stdio: "inherit" });
execSync("npm run build", { cwd: game, stdio: "inherit" });
rmSync(play, { recursive: true, force: true });
cpSync(`${game}dist`, play, { recursive: true });
