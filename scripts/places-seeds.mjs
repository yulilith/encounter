/* Makes the sample places for the places prototype (places.html) out of content this project already holds:
   the Met open-access objects gathered by scripts/met-pull.mjs and the curated things in content/world.json.
   Everything in a sample place is real and links to its source. The people are not: sample places are named after
   plants and marked as samples wherever they show.

     node scripts/places-seeds.mjs      writes src/places/seeds.json and copies the pictures it uses to public/places/ */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const met = JSON.parse(fs.readFileSync(path.join(root, "content/met/selection.json"), "utf8")).things;
const world = JSON.parse(fs.readFileSync(path.join(root, "content/world.json"), "utf8")).things;
const PER_PLACE = 7;
const picDir = path.join(root, "public/places");
fs.mkdirSync(picDir, { recursive: true });

/* The Met's highlights first, and no two from the same country in a row where that can be helped. */
function fromMet(district) {
  const pool = met.filter(t => t.district === district && t.h && t.w).sort((a, b) => Number(b.highlight) - Number(a.highlight));
  const out = [], seen = new Map();
  for (const t of pool) { if ((seen.get(t.region) ?? 0) < 2) { out.push(t); seen.set(t.region, (seen.get(t.region) ?? 0) + 1); } if (out.length === PER_PLACE) break; }
  return out.map(t => {
    fs.copyFileSync(path.join(root, "content/met", t.thumb), path.join(picDir, t.id + ".jpg"));
    return { title: t.title, text: t.why.replace(/^Here among [^.]*? because /, "").replace(/^./, c => c.toUpperCase()), site: "The Metropolitan Museum of Art · " + t.made, url: t.link, img: `places/${t.id}.jpg`, w: t.w, h: t.h };
  });
}
const fromWorld = strands => world.filter(t => t.link && t.strands.some(s => strands.includes(s))).slice(0, PER_PLACE)
  .map(t => ({ title: t.title, text: t.body, site: t.src, url: t.link }));

const places = [
  { id: "sample-pine", name: "Pine", about: "fierce guardians", things: fromMet("protectors") },
  { id: "sample-plum", name: "Plum", about: "the teaching written down", things: fromMet("words") },
  { id: "sample-lotus", name: "Lotus", about: "bodhisattvas", things: fromMet("bodhisattvas") },
  { id: "sample-bamboo", name: "Bamboo", about: "sugar and factories", things: fromWorld(["sugar", "factories", "harbor"]) },
  { id: "sample-willow", name: "Willow", about: "home kitchens", things: fromWorld(["home", "tv", "measure", "together"]) },
  { id: "sample-fern", name: "Fern", about: "monks and teachers", things: fromMet("teachers") },
  { id: "sample-moss", name: "Moss", about: "things for practice", things: fromMet("ritual") },
];
fs.mkdirSync(path.join(root, "src/places"), { recursive: true });
fs.writeFileSync(path.join(root, "src/places/seeds.json"), JSON.stringify(places, null, 1));
console.log(places.map(p => `${p.name}: ${p.things.length}`).join(", "));
