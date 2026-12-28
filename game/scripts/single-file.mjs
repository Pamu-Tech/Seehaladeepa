// Makes one HTML file that opens with a double click, for trying the game without a server.
// Usage: node scripts/single-file.mjs OUT.html   Not for the website: it loads everything at once.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { build } from "vite";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

execFileSync(process.execPath, [fileURLToPath(new URL("build-content.mjs", import.meta.url))]);

const result = await build({ logLevel: "warn", build: { write: false, rollupOptions: { output: { codeSplitting: false } } } });
const output = [result].flat()[0].output;
const js = output.find((o) => o.type === "chunk" && o.isEntry).code;
const css = output.find((o) => o.fileName.endsWith(".css")).source;
const types = { json: "application/json", webp: "image/webp", m4a: "audio/mp4", glb: "model/gltf-binary", bin: "application/octet-stream" };
const files = {};
for (const dir of ["../public/assets/", "../public/data/"].map((d) => new URL(d, import.meta.url)))
  for (const f of await readdir(dir)) files[f] = `data:${types[f.split(".").pop()]};base64,${(await readFile(new URL(f, dir))).toString("base64")}`;
const page = (await readFile(new URL("../index.html", import.meta.url), "utf8"))
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script>
const files = ${JSON.stringify(files)};
const inside = (u) => files[String(u).split("/").pop()] ?? u;
const realFetch = window.fetch.bind(window), RealAudio = window.Audio;
window.fetch = (u, o) => realFetch(inside(u), o);
window.Audio = function (u) { return new RealAudio(inside(u)); };
</script>
<script type="module">${js.replaceAll("</script", "<\\/script")}</script>`);
await writeFile(process.argv[2], page);
console.log(process.argv[2], page.length, "bytes");
