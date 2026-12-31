// Compresses the Blender output for the web. Usage: node scripts/pack-assets.mjs BLENDER_OUT_DIR [GROUP ...]
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample, simplifyPrimitive, weldPrimitive } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { createHash } from "node:crypto";
import { readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

const from = process.argv[2];
const to = fileURLToPath(new URL("../public/assets/", import.meta.url));
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const all = ["guide", "visitor", "vijaya", "holyman", "follower1", "follower2", "follower3", "follower4", "follower5", "moves_m", "moves_f", "library", "ship", "nature", "camp", "animals", "kuveni", "yakkha1", "yakkha2", "yakkha3", "vijaya_old", "upatissa", "queen", "messenger", "son", "daughter", "props", "cave", "town"];
for (const name of process.argv.length > 3 ? process.argv.slice(3) : all) {
  const doc = await io.read(join(from, `${name}.glb`));
  // Round leaves and flowers look the same with far fewer triangles. There are hundreds of them.
  for (const node of doc.getRoot().listNodes()) if (/^(tree_._LOD0|flowers)/.test(node.getName())) for (const p of node.getMesh()?.listPrimitives() ?? []) {
    weldPrimitive(p);
    simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.35, error: 0.02 });
  }
  await doc.transform(dedup(), prune(), resample(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(join(to, `${name}.glb`), doc);
  console.log(name, (await stat(join(from, `${name}.glb`))).size, "to", (await stat(join(to, `${name}.glb`))).size);
}

// The size and hash of each file are kept in the list of sources and licences, and a test compares them.
const list = new URL("../../assets-source/manifest.json", import.meta.url);
const manifest = JSON.parse(await readFile(list, "utf8"));
for (const f of manifest.assets.flatMap((a) => a.files)) {
  if (!f.path.startsWith("game/public/assets/")) continue;
  const data = await readFile(new URL(`../../${f.path}`, import.meta.url));
  f.bytes = data.length;
  f.sha256 = createHash("sha256").update(data).digest("hex");
}
await writeFile(list, `${JSON.stringify(manifest, null, 2)}\n`);
