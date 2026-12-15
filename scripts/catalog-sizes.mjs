// Records the width and height of every picture and film in src/catalog/media, so the catalog can hold each one's
// space before it loads and a jump to a section lands where it should. Run after scripts/catalog-data.mjs.
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";

const dir = "src/catalog/media", sizes = {};
for (const f of readdirSync(dir).sort()) {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", `${dir}/${f}`]).toString().trim();
  const [w, h] = out.split(",").map(Number);
  if (w && h) sizes[f] = [w, h];
}
writeFileSync("src/catalog/sizes.json", JSON.stringify(sizes));
console.log("sizes", Object.keys(sizes).length);
