/* Fetches the three typefaces (latin only) from Google Fonts into extension/fonts/, so the extension
   carries its own fonts. Run once: node scripts/fetch-fonts.mjs. All three are under the Open Font License.
   Two more typefaces are kept as files and listed below. */
import { mkdir, writeFile } from "node:fs/promises";

const CSS = "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400&family=Nanum+Pen+Script&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;1,6..72,300&display=swap";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

const css = await (await fetch(CSS, { headers: { "User-Agent": UA } })).text();
const list = [], files = new Map();
for (const m of css.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face\s*{([^}]+)}/g)) {
  if (m[1] !== "latin" && m[1] !== "latin-ext") continue;
  const get = k => m[2].match(new RegExp(k + ":\\s*([^;]+);"))?.[1].trim() ?? "";
  const url = m[2].match(/url\((https:[^)]+\.woff2)\)/)?.[1];
  if (!url) continue;
  const family = get("font-family").replace(/['"]/g, "");
  if (!files.has(url)) files.set(url, `${family.replace(/\s+/g, "")}-${get("font-style")}-${m[1]}-${files.size}.woff2`);
  list.push({ family, style: get("font-style"), weight: get("font-weight"), range: get("unicode-range"), file: files.get(url) });
}
/* Krikikrak Tape (titles and larger text) and Aujournuit (small text) are not on Google Fonts. Their files are kept in
   extension/fonts/ with their licences, and are only listed here so the list survives a re-run. */
const ALL = "U+0000-FFFF";
list.push(
  /* Tape Light is the one weight used: it answers for both 300 and 400, so all larger text is light. */
  { family: "Krikikrak Tape", style: "normal", weight: "300 400", range: ALL, file: "KrikikrakTape-Light.woff2" },
  { family: "Aujournuit", style: "normal", weight: "400", range: ALL, file: "Aujournuit-Regular.woff2" },
);
await mkdir("extension/fonts", { recursive: true });
for (const [url, file] of files) await writeFile("extension/fonts/" + file, Buffer.from(await (await fetch(url)).arrayBuffer()));
await writeFile("src/extension/fonts.json", JSON.stringify(list, null, 2) + "\n");
console.log(`${files.size} font files, ${list.length} faces`);
