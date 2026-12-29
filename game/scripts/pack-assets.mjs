// Compresses the Blender output for the web. Usage: node scripts/pack-assets.mjs BLENDER_OUT_DIR [GROUP ...]
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { copyFile, stat } from "node:fs/promises";
import { join } from "node:path";

const from = process.argv[2];
const to = fileURLToPath(new URL("../public/assets/", import.meta.url));
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const all = ["shelter", "forest", "dig", "explorer", "guide", "archive", "shore", "follower", "vijaya", "kuvanna"];
for (const name of process.argv.length > 3 ? process.argv.slice(3) : all) {
  const doc = await io.read(join(from, `${name}.glb`));
  await doc.transform(dedup(), prune(), resample(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(join(to, `${name}.glb`), doc);
  console.log(name, (await stat(join(from, `${name}.glb`))).size, "to", (await stat(join(to, `${name}.glb`))).size);
}
await copyFile(join(from, "assets.json"), join(to, "assets.json"));
