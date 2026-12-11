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
  return out.map(shape);
}
function shape(t) {
  used.add(t.id);
    fs.copyFileSync(path.join(root, "content/met", t.thumb), path.join(picDir, t.id + ".jpg"));
    return { title: t.title, text: t.why.replace(/^Here among [^.]*? because /, "").replace(/^./, c => c.toUpperCase()), site: "The Metropolitan Museum of Art · " + t.made, url: t.link, img: `places/${t.id}.jpg`, w: t.w, h: t.h };
}
const used = new Set();
function fromRegion(district, region, n) {
  const pool = met.filter(t => t.district === district && t.region === region && t.h && t.w && !used.has(t.id)).sort((a, b) => Number(b.highlight) - Number(a.highlight)).slice(0, n);
  return pool.map(shape);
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
  /* More samples (11 December 2026), so the wall is a full sheet. Each is one kind of Met object from one part of the
     world, and none repeats an object an earlier sample holds. They hold different numbers of things on purpose: a plant
     is as grown as what it holds. */
  ...[
    ["maple", "Maple", "the Buddha, in Southeast Asia", "buddha", "Southeast Asia", 6],
    ["cedar", "Cedar", "buddhas of Japan", "buddhas", "Japan", 7],
    ["iris", "Iris", "guardians of Japan", "protectors", "Japan", 4],
    ["peony", "Peony", "teachers of China", "teachers", "China", 7],
    ["ginkgo", "Ginkgo", "written in Nepal", "words", "Nepal", 5],
    ["camellia", "Camellia", "ritual things of Tibet", "ritual", "Tibet", 6],
    ["reed", "Reed", "the Buddha, in South Asia", "buddha", "South Asia", 3],
    ["magnolia", "Magnolia", "bodhisattvas of China", "bodhisattvas", "China", 7],
    ["juniper", "Juniper", "ritual things of China", "ritual", "China", 5],
    ["wisteria", "Wisteria", "bodhisattvas of Japan", "bodhisattvas", "Japan", 6],
    ["cypress", "Cypress", "the Buddha, in Central Asia", "buddha", "Central Asia", 2],
    ["aster", "Aster", "teachers of Japan", "teachers", "Japan", 7],
    ["clover", "Clover", "bodhisattvas of Korea", "bodhisattvas", "Korea", 4],
  ].map(([id, name, about, district, region, n]) => ({ id: "sample-" + id, name, about, things: fromRegion(district, region, n) })),
];
/* Friends with a wide range (Lilith, 11 December 2026): it made no sense that every sample kept Buddhist art. Only Aiko
   (sample-lotus) keeps the Met's bodhisattvas now; Ravi and Noor keep their Boston pages; everyone else is a made-up
   friend from content/friends.json, whose pages are real and checked by scripts/check-friends.mjs. */
const friends = JSON.parse(fs.readFileSync(path.join(root, "content/friends.json"), "utf8")).friends;
for (const p of places) {
  const f = friends[p.id.replace("sample-", "")];
  if (f) { p.about = f.about; p.things = f.things.map(([url, title, site, text]) => ({ title, text, site, url })); }
}
fs.mkdirSync(path.join(root, "src/places"), { recursive: true });
/* The samples carry made-up first names, not plant names (Lilith, 11 December 2026): a plant name on a sample did not
   match the plant it grew, and the names are people's to choose. The ids keep the old words so saved walls still work. */
const NAMES = ["Mina", "Theo", "Aiko", "Ravi", "Noor", "Jun", "Sol", "Inés", "Kofi", "Wren", "Tariq", "Linh", "Oskar", "Paloma", "Emeka", "Suri", "Dara", "Hoang", "Maud", "Zeynep"];
places.forEach((p, i) => { p.name = NAMES[i] ?? p.name; });
fs.writeFileSync(path.join(root, "src/places/seeds.json"), JSON.stringify(places, null, 1));
console.log(places.map(p => `${p.name}: ${p.things.length}`).join(", "));
