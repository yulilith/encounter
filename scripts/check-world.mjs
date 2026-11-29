/* Places content/world.json with the current config and reports anything worth a look:
   overlaps, cards on the page, things that drifted away from their strands.
   Run with `npm run check:world` after changing content or placement numbers. */
import { build } from "vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "node_modules/.cache/check-world");
await build({
  root, logLevel: "silent", configFile: false,
  build: { outDir, emptyOutDir: true, minify: false, lib: { entry: path.join(root, "src/world/placement.ts"), formats: ["es"], fileName: "placement" } },
});
const { placeWorld, checkWorld } = await import(pathToFileURL(path.join(outDir, "placement.js")).href + "?" + Date.now());
const content = JSON.parse(fs.readFileSync(path.join(root, "content/world.json"), "utf8"));

const a = placeWorld(content), b = placeWorld(content);
const problems = checkWorld(a);
if (JSON.stringify(a) !== JSON.stringify(b)) problems.push("placing the world twice gave two different worlds");

const at = t => `${String(Math.round(t.x)).padStart(6)},${String(Math.round(t.y)).padStart(6)}`;
console.log("crossings");
for (const c of a.crossings) console.log(`  ${at(c)}  ${c.title}`);
console.log("things");
for (const t of a.things) console.log(`  ${at(t)}  ${t.title}  (${t.why})`);
console.log(problems.length ? "\nworth a look:\n- " + problems.join("\n- ") : "\nno problems found");
process.exit(problems.length ? 1 : 0);
