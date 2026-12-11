/* Gathers candidates for a map made ahead of time: Buddhist art from the Metropolitan Museum's Open Access collection.
   Only works the museum marks as public domain, and that have a picture, are kept.

   This only gathers and gives each object a first guess at a district. Deciding which objects go on the map, and where,
   is done afterwards (scripts/met-sheet.mjs and content/met/sorting.json), and a person cuts that list.

     node scripts/met-pull.mjs               choose from the catalogue, read the chosen records, write content/met/candidates.json and .tsv
     node scripts/met-pull.mjs --per 60      how many to choose per district before pictures are checked (default 60)
     node scripts/met-pull.mjs --images      also fetch each candidate's picture and write a small copy to content/met/thumbs/

   Choosing is done from the museum's own catalogue file (MetObjects.csv, about 340 MB, from github.com/metmuseum/openaccess),
   downloaded once into node_modules/.cache/met/. The catalogue has no picture addresses, so each chosen object's record is then
   read from the museum's API, one at a time and slowly: asking quickly gets this machine turned away for a while.
   Records and pictures are kept in node_modules/.cache/met/, so a second run asks for nothing twice. No key is needed. */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://collectionapi.metmuseum.org/public/collection/v1/objects/";
const CATALOGUE = "https://github.com/metmuseum/openaccess/raw/master/MetObjects.csv";
const AGENT = "MapPrep/0.1 (course project; reads public-domain records once, slowly)";
const DEPARTMENT = "Asian Art";
const GAP_MS = 700;           // between two requests to the museum
const TURNED_AWAY_MS = 90000; // how long to wait after being turned away before trying again
const THUMB_PX = 520;         // longest side of the small copy
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const per = Number(arg("--per")) || 60;
const wantImages = process.argv.includes("--images");

const cache = path.join(root, "node_modules/.cache/met");
const outDir = path.join(root, "content/met");
for (const d of ["openaccess", "objects", "images"]) fs.mkdirSync(path.join(cache, d), { recursive: true });
fs.mkdirSync(path.join(outDir, "thumbs"), { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- The catalogue ---------- */
const csvFile = path.join(cache, "openaccess/MetObjects.csv");
if (!fs.existsSync(csvFile)) {
  console.log("Downloading the museum's catalogue file (about 340 MB)…");
  const res = await fetch(CATALOGUE, { redirect: "follow" });
  if (!res.ok) throw new Error(`the catalogue answered ${res.status}`);
  fs.writeFileSync(csvFile, Buffer.from(await res.arrayBuffer()));
}

/* One CSV record into its fields. Quoted fields can hold commas, doubled quotes and line breaks. */
function fields(rec) {
  const out = []; let cur = "", quoted = false;
  for (let i = 0; i < rec.length; i++) {
    const ch = rec[i];
    if (quoted) { if (ch === '"') { if (rec[i + 1] === '"') { cur += '"'; i++; } else quoted = false; } else cur += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
/* Reads the file record by record: a line break inside quotes belongs to the record, so lines are joined until the quotes balance. */
async function* records(file) {
  let rest = "", held = null;
  const quotes = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 34) n++; return n; };
  for await (const chunk of fs.createReadStream(file, { encoding: "utf8", highWaterMark: 1 << 22 })) {
    const lines = (rest + chunk).split("\n"); rest = lines.pop();
    for (const line of lines) {
      const rec = held === null ? line : held + "\n" + line;
      if (quotes(rec) % 2) held = rec; else { held = null; yield rec.replace(/\r$/, ""); }
    }
  }
  if (rest) yield (held === null ? rest : held + "\n" + rest);
}

/* ---------- What counts as Buddhist, and a first guess at where it belongs ---------- */
const TAGGED = /Buddh|Bodhisattva|Guanyin|Avalokite|Monks|Stupas|Mandalas|Sutras|Arhats|Luohans|Maitreya|Amitabha|Manjushri|Shakyamuni|Vajrapani/i;
const TITLED = /buddh|bodhisattva|shakyamuni|sakyamuni|amitabha|amida\b|amitayus|vairocana|dainichi|maitreya|avalokit|lokeshvara|guanyin|kannon|manjushri|monju|jiz[oō]|ksitigarbha|samantabhadra|fugen|\btara\b|fud[oō]|mahakala|vajra|lokapala|guardian king|heavenly king|arhat|luohan|rakan|lohan|bodhidharma|daruma|sutra|sūtra|mandala|stupa|reliquary|thangka|parinirvana|jataka|dharani|\blama\b|\bzen\b|chan master|pagoda|nirvana|wheel of (life|existence)|pure land|prajnaparamita|dakini|esoteric|tantric|my[oō][- ]?[oō]/i;

/* Districts are tried in this order; the first whose pattern is found in the title or object name wins.
   An object's kind (a book, a ritual thing) is looked at before who it shows. This is a first guess only. */
const DISTRICTS = [
  ["words", /sutra|sūtra|manuscript|\bfolio|leaf from|dharani|scripture|book cover|calligraphy|inscription|rubbing|colophon/i],
  ["ritual", /stupa|reliquary|vajra\b|\bbell\b|ritual|censer|incense|kesa|vestment|altar|shrine|votive|pagoda|alms bowl|rosary|prayer|kundika|butter lamp|conch|thunderbolt|dagger|phurba|staff finial|pilgrim/i],
  ["teachers", /arhat|luohan|lohan|rakan|bodhidharma|daruma|\bmonk|priest|patriarch|\blama\b|abbot|\bmaster\b|disciple|ananda|kashyapa|hotei|budai|k[uū]kai|k[oō]b[oō] daishi|sh[oō]toku|mahasiddha|padmasambhava|milarepa|tsongkhapa|kanzan|jittoku|hanshan|shide|\bnun\b/i],
  ["protectors", /guardian|lokapala|heavenly king|fud[oō]|achala|acala|mahakala|vajrapani|vajrabhairava|yamantaka|\byama\b|wrathful|dharmapala|hayagriva|my[oō][- ]?[oō]|bishamon|vaishravana|protector|ni[oō]\b|hevajra|chakrasamvara|vajravarahi|dakini|vajrayogini|kurukulla|\blion\b|garuda/i],
  ["bodhisattvas", /bodhisattva|avalokit|lokeshvara|guanyin|kuan-?yin|kannon|manjushri|monju|maitreya|\btara\b|jiz[oō]|ksitigarbha|samantabhadra|fugen|padmapani|vajrasattva|prajnaparamita|cundi|marichi/i],
  ["buddhas", /amitabha|amida\b|amitayus|vairocana|dainichi|medicine buddha|bhaishajyaguru|yakushi|akshobhya|ratnasambhava|amoghasiddhi|pure land|paradise|mandala|raig[oō]|cosmic|five buddhas|thousand buddhas|buddha of|wheel of (life|existence)|cosmolog/i],
  ["buddha", /buddha|shakyamuni|sakyamuni|parinirvana|jataka|siddhartha|great departure|footprint|enlightenment|first sermon/i],
];
/* The title and object name are looked at first; only when they say nothing are the museum's subject tags used.
   (The catalogue file leaves most titles blank, so the first choosing leans on tags; the full record then settles it.) */
const district = (text, tags) => DISTRICTS.find(([, re]) => re.test(text))?.[0] ?? DISTRICTS.find(([, re]) => re.test(tags))?.[0] ?? "unsorted";
const REGIONS = [
  ["Central Asia", /central asia|mongolia|xinjiang|afghanistan/i], ["Tibet", /tibet/i], ["Nepal", /nepal/i], ["Japan", /japan/i], ["Korea", /korea/i], ["China", /china/i],
  ["South Asia", /india|pakistan|gandhara|bangladesh|kashmir|sri lanka/i], ["Southeast Asia", /thailand|cambodia|indonesia|burma|myanmar|vietnam|java|sumatra|laos|malaysia/i],
];
const region = culture => REGIONS.find(([, re]) => re.test(culture))?.[0] ?? "elsewhere";
/* Kinds left out: prints and small carvings carry Buddhist tags for passing reasons far more often than not. */
const LEFT_OUT = /^(Prints|Netsuke|Snuff Bottles|Inr[oō]|Illustrated Books)$/i;

console.log("Reading the catalogue…");
const pool = [];
let head = null, col = null;
for await (const rec of records(csvFile)) {
  if (!head) { head = fields(rec.replace(/^﻿/, "")); col = Object.fromEntries(head.map((h, i) => [h, i])); continue; }
  if (!rec.includes(DEPARTMENT)) continue;
  const f = fields(rec), g = name => f[col[name]] ?? "";
  if (g("Department") !== DEPARTMENT || g("Is Public Domain") !== "True" || LEFT_OUT.test(g("Classification"))) continue;
  const text = g("Title") + " " + g("Object Name"), tagged = TAGGED.test(g("Tags")), titled = TITLED.test(text);
  if (!tagged && !titled) continue;
  const highlight = g("Is Highlight") === "True", onView = !!g("Gallery Number"), timeline = g("Is Timeline Work") === "True";
  pool.push({
    id: Number(g("Object ID")), district: district(text, g("Tags")), region: region(g("Culture")),
    score: 3 * highlight + 2 * onView + timeline + tagged + titled, highlight, onView,
  });
}
console.log(`${pool.length} public-domain objects read as Buddhist.`);

/* Per district, take turns between regions (best first within each), so no district is all one country. */
const chosen = [];
for (const d of [...DISTRICTS.map(x => x[0]), "unsorted"]) {
  const byRegion = new Map();
  for (const o of pool.filter(o => o.district === d).sort((a, b) => b.score - a.score || a.id - b.id)) byRegion.set(o.region, [...(byRegion.get(o.region) ?? []), o]);
  const queues = [...byRegion.values()].sort((a, b) => b.length - a.length), take = d === "unsorted" ? Math.round(per / 2) : per;
  let got = 0;
  while (got < take && queues.some(q => q.length)) for (const q of queues) { if (got < take && q.length) { chosen.push(q.shift()); got++; } }
  console.log(`  ${d.padEnd(13)} ${String(pool.filter(o => o.district === d).length).padStart(5)} in the catalogue, ${got} chosen`);
}
if (process.argv.includes("--dry")) process.exit(0);

/* ---------- Records, slowly ---------- */
let asked = 0;
async function gently(url, as) {
  for (let n = 0; n < 4; n++) {
    if (asked++) await sleep(GAP_MS);
    try {
      const res = await fetch(url, { headers: { "user-agent": AGENT } });
      if (res.ok) return as === "json" ? await res.json() : Buffer.from(await res.arrayBuffer());
      await res.body?.cancel();
      if (res.status === 404) return null;
      if (res.status === 403) { console.log(`  turned away; waiting ${TURNED_AWAY_MS / 1000} seconds`); await sleep(TURNED_AWAY_MS); }
    } catch { await sleep(2000); }
  }
  return undefined; // gave up
}
console.log(`\nReading ${chosen.length} records (about ${Math.ceil(chosen.length * GAP_MS / 60000)} minutes when none are kept yet)…`);
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const candidates = [];
let n = 0;
for (const c of chosen) {
  const file = path.join(cache, "objects", c.id + ".json");
  const o = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : await gently(API + c.id, "json");
  if (o === undefined) { console.log("  the museum keeps turning this machine away; stopping here with what has been read. Run again later to carry on."); break; }
  if (o && !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(o));
  if (++n % 50 === 0) console.log(`  ${n}`);
  if (!o || !o.isPublicDomain || !o.primaryImageSmall) continue;
  candidates.push({
    id: o.objectID, district: district(o.title + " " + o.objectName, (o.tags ?? []).map(t => t.term).join("|")), region: c.region, highlight: c.highlight, onView: c.onView, score: c.score,
    title: o.title, name: o.objectName, culture: o.culture, period: o.period, date: o.objectDate, begin: o.objectBeginDate, end: o.objectEndDate,
    medium: o.medium, classification: o.classification, artist: o.artistDisplayName, tags: (o.tags ?? []).map(t => t.term),
    image: o.primaryImageSmall, link: o.objectURL, credit: o.creditLine,
  });
}
fs.writeFileSync(path.join(outDir, "candidates.json"), JSON.stringify(candidates, null, 1));
fs.writeFileSync(path.join(outDir, "candidates.tsv"), candidates.map(c =>
  [c.id, c.district, c.region, c.highlight ? "H" : "", c.onView ? "view" : "", short(c.title, 80), c.name, c.culture, short([c.period, c.date].filter(Boolean).join(", "), 50), short(c.medium, 40), short(c.tags.join(","), 50)].join("\t")).join("\n"));
console.log(`\n${candidates.length} of ${n} have a picture. Written to content/met/candidates.json and candidates.tsv`);

/* ---------- Pictures: the museum's web-size copy, then a smaller one of our own ---------- */
if (wantImages) {
  console.log("\nFetching pictures…");
  let made = 0;
  for (const c of candidates) {
    const big = path.join(cache, "images", c.id + ".jpg"), small = path.join(outDir, "thumbs", c.id + ".jpg");
    if (!fs.existsSync(big)) {
      const bytes = await gently(c.image, "bytes");
      if (bytes === undefined) { console.log("  turned away; stopping. Run again later to carry on."); break; }
      if (!bytes) continue;
      fs.writeFileSync(big, bytes);
    }
    if (!fs.existsSync(small)) execFileSync("sips", ["-Z", String(THUMB_PX), "-s", "format", "jpeg", "-s", "formatOptions", "72", big, "--out", small], { stdio: "ignore" });
    if (++made % 50 === 0) console.log(`  ${made}`);
  }
  console.log(`${made} pictures in content/met/thumbs/`);
}
