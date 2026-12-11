/* Turns the gathered Met candidates (content/met/candidates.json, from scripts/met-pull.mjs) and the sorting file
   (content/met/sorting.json) into:
     content/met/selection.json   what goes on the map: each object with its district and its why-line
     content/met/sheet.html       a contact sheet of every candidate with a picture, by district, for cutting the list by hand

     node scripts/met-sheet.mjs

   Nothing is asked of the museum here. One gloss in sorting.json decides both an object's district and the reason in its why-line (see glossFor below). */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../content/met");
const candidates = JSON.parse(fs.readFileSync(path.join(dir, "candidates.json"), "utf8"));
const sorting = JSON.parse(fs.readFileSync(path.join(dir, "sorting.json"), "utf8"));
const glosses = sorting.glosses.map(([re, district, reason, flag]) => ({ re: new RegExp(re, "i"), district, reason, flag }));
const leave = new RegExp(sorting.leave, "i");
const districts = new Map(sorting.districts.map(d => [d.id, d]));
const dropped = new Set(sorting.drop.map(Number));

/* The museum writes titles as "original script|English". The English part is the title; the rest is kept beside it. */
function titles(c) {
  const parts = (c.title || "").split("|").map(s => s.trim()).filter(Boolean);
  const title = parts.pop() || c.name || "Untitled";
  return { title, original: parts.join(" · ") };
}

/* Which gloss speaks for an object. The gloss gives both the district and the reason.
   1. A page of a book is a page whatever it pictures: glosses flagged "first" are tried on the whole title before anything else.
   2. Then the head of the title, up to "with", "attended by", a colon and the like, so that "Buddha attended by Avalokiteshvara"
      is filed by the Buddha. Whatever is named earliest in the head wins, and a named figure or thing beats the plain words
      "buddha", "bodhisattva" and "monk" (flagged "generic").
   3. Then the whole title, the same way.
   4. Last, the museum's subject tags. A why-line reached this way is marked weak on the sheet. */
const HEAD_ENDS = /[:;]|,? (?:attended|flanked|surrounded|accompanied) by\b| with\b|, from\b/i;
function earliest(list, text) {
  let best = null, at = Infinity;
  for (const g of list) { const i = text.search(g.re); if (i >= 0 && i < at) { best = g; at = i; } }
  return best;
}
const firsts = glosses.filter(g => g.flag === "first"), named = glosses.filter(g => !g.flag), plain = glosses.filter(g => g.flag === "generic");
function glossFor(title, tags) {
  const head = title.split(HEAD_ENDS)[0].trim() || title;
  const sure = earliest(firsts, title) ?? earliest(named, head) ?? earliest(plain, head) ?? earliest(named, title) ?? earliest(plain, title);
  if (sure) return { ...sure, weak: false };
  const guess = named.find(g => g.re.test(tags)) ?? plain.find(g => g.re.test(tags));
  return guess ? { ...guess, weak: true } : null;
}

/* Picture sizes, read in one go, so the map can lay cards out without loading the pictures first. */
const withThumb = candidates.filter(c => fs.existsSync(path.join(dir, "thumbs", c.id + ".jpg")));
const sizes = new Map();
for (let i = 0; i < withThumb.length; i += 100) {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", ...withThumb.slice(i, i + 100).map(c => path.join(dir, "thumbs", c.id + ".jpg"))], { encoding: "utf8" });
  for (const m of out.matchAll(/(\d+)\.jpg\n\s*pixelWidth: (\d+)\n\s*pixelHeight: (\d+)/g)) sizes.set(Number(m[1]), [Number(m[2]), Number(m[3])]);
}

const things = withThumb.map(c => {
  const { title, original } = titles(c);
  const tags = c.tags.join("|");
  const left = leave.test(title) || /Hinduism|Jainism/.test(tags);
  const gloss = left ? null : glossFor(title, tags);
  const district = left ? "unsorted" : sorting.moves[c.id] ?? gloss?.district ?? "unsorted";
  const d = districts.get(district);
  const why = d ? sorting.why[c.id] ?? `Here among ${d.among} because ${gloss?.reason ?? "the museum keeps it with its Buddhist art"}.` : "";
  const [w, h] = sizes.get(c.id) ?? [0, 0];
  return {
    id: c.id, district, title, original, why, glossed: !!sorting.why[c.id] || (!!gloss && !gloss.weak), kept: !!d && !dropped.has(c.id),
    made: [c.culture, c.period, c.date].filter(Boolean).join(", "), region: c.region, medium: c.medium, artist: c.artist, credit: c.credit,
    link: c.link, thumb: `thumbs/${c.id}.jpg`, w, h, highlight: c.highlight, onView: c.onView, tags: c.tags,
  };
});

const kept = things.filter(t => t.kept);
fs.writeFileSync(path.join(dir, "selection.json"), JSON.stringify({ source: "The Metropolitan Museum of Art, Open Access (public domain works)", districts: sorting.districts, things: kept.map(({ kept, glossed, tags, ...t }) => t) }, null, 1));

/* ---------- The contact sheet ---------- */
const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const groups = [...sorting.districts.map(d => d.id), "unsorted"];
const card = t => `<figure data-id="${t.id}" data-district="${esc(t.district)}" class="${t.kept ? "" : "cut"}">
  <img loading="lazy" src="${t.thumb}" width="${t.w}" height="${t.h}" alt="">
  <figcaption><b>${esc(t.title)}</b>${t.highlight ? ' <i title="a museum highlight">★</i>' : ""}<br><span>${esc(t.made)}</span><br><em class="${t.glossed ? "" : "weak"}">${esc(t.why) || "not on the map: no district yet"}</em>
  <br><select>${groups.map(g => `<option${g === t.district ? " selected" : ""}>${g}</option>`).join("")}</select> <a href="${esc(t.link)}" target="_blank" rel="noopener">at the Met</a> <small>${t.id}</small></figcaption></figure>`;
const html = `<!doctype html><meta charset="utf-8"><title>Met candidates: contact sheet</title>
<style>
  body { font: 14px/1.4 -apple-system, system-ui, sans-serif; margin: 0 24px 120px; color: #222; background: #f6f4ef; }
  h1 { font-size: 20px; margin: 24px 0 4px; } h2 { font-size: 17px; margin: 40px 0 4px; position: sticky; top: 0; background: #f6f4ef; padding: 8px 0; z-index: 1; }
  p { max-width: 70ch; margin: 4px 0 12px; color: #555; }
  section { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 18px 14px; align-items: start; }
  figure { margin: 0; cursor: pointer; } figure img { width: 100%; height: auto; display: block; background: #e4e0d6; border-radius: 3px; }
  figcaption { font-size: 12px; padding-top: 5px; } figcaption span { color: #666; } figcaption em { color: #444; } figcaption em.weak { color: #a05a00; }
  figcaption small { color: #999; } figcaption i { color: #b8860b; font-style: normal; } select { font-size: 11px; }
  figure.cut img { opacity: .18; filter: grayscale(1); } figure.cut figcaption b { text-decoration: line-through; }
  #bar { position: fixed; left: 0; right: 0; bottom: 0; background: #222; color: #eee; padding: 10px 24px; display: flex; gap: 16px; align-items: center; z-index: 2; font-size: 13px; }
  #bar button { font: inherit; padding: 5px 12px; border-radius: 4px; border: 0; cursor: pointer; } #counts { flex: 1; }
</style>
<h1>Met candidates: contact sheet</h1>
<p>${things.length} public-domain objects with a picture, by district. Click a picture to cut it or bring it back; use the menu under it to move it to another district. A why-line in orange is a guess from the museum's subject tags, because nothing in the title settled it. Your choices are remembered in this browser. When you are done, press “copy my choices” and paste the result to Claude, or into <code>content/met/sorting.json</code>.</p>
${groups.map(g => { const d = districts.get(g), list = things.filter(t => t.district === g); return `<h2 id="${g}">${esc(d?.title ?? "Unsorted (not on the map unless moved)")} <small data-count="${g}"></small></h2>${d ? `<p>${esc(d.body)}</p>` : ""}<section data-group="${g}">${list.map(card).join("\n")}</section>`; }).join("\n")}
<div id="bar"><span id="counts"></span><button id="copy">copy my choices</button><button id="reset">forget my choices</button></div>
<script>
const KEY = "met-sheet-choices", start = ${JSON.stringify(Object.fromEntries(things.map(t => [t.id, { d: t.district, cut: !t.kept }])))};
const mine = JSON.parse(localStorage.getItem(KEY) || "{}");
const figs = [...document.querySelectorAll("figure")];
function show() {
  const n = {};
  for (const f of figs) {
    const id = f.dataset.id, c = { ...start[id], ...mine[id] };
    f.classList.toggle("cut", c.cut); f.querySelector("select").value = c.d;
    const home = document.querySelector('section[data-group="' + c.d + '"]'); if (f.parentNode !== home) home.append(f);
    if (!c.cut && c.d !== "unsorted") n[c.d] = (n[c.d] || 0) + 1;
  }
  for (const el of document.querySelectorAll("[data-count]")) el.textContent = (n[el.dataset.count] || 0) + " kept";
  document.getElementById("counts").textContent = Object.values(n).reduce((a, b) => a + b, 0) + " on the map";
  localStorage.setItem(KEY, JSON.stringify(mine));
}
for (const f of figs) {
  const id = f.dataset.id;
  f.querySelector("img").onclick = () => { mine[id] = { ...start[id], ...mine[id] }; mine[id].cut = !mine[id].cut; show(); };
  f.querySelector("select").onchange = e => { mine[id] = { ...start[id], ...mine[id], d: e.target.value }; show(); };
}
document.getElementById("copy").onclick = async () => {
  const drop = [], moves = {};
  for (const id in start) { const c = { ...start[id], ...mine[id] }; if (c.cut) drop.push(+id); if (c.d !== start[id].d) moves[id] = c.d; }
  const text = JSON.stringify({ drop, moves });
  try { await navigator.clipboard.writeText(text); document.getElementById("copy").textContent = "copied"; } catch { prompt("Copy this:", text); }
};
document.getElementById("reset").onclick = () => { for (const k in mine) delete mine[k]; show(); };
show();
</script>`;
fs.writeFileSync(path.join(dir, "sheet.html"), html);

const count = id => kept.filter(t => t.district === id).length;
console.log(`${things.length} candidates with a picture; ${kept.length} on the map, ${things.filter(t => t.district === "unsorted").length} unsorted, ${things.filter(t => dropped.has(t.id)).length} dropped.`);
for (const d of sorting.districts) console.log(`  ${d.title.padEnd(22)} ${count(d.id)}`);
console.log(`  why-lines from a gloss: ${kept.filter(t => t.glossed).length}; guessed from the museum's tags: ${kept.filter(t => !t.glossed).length}`);
