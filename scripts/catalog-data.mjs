/* Turns the catalog read out of Figma (content/catalog/catalog.json, with its pictures in content/catalog/img and
   docs/catalog-captures) into the web catalog's data: src/catalog/data.json, and web-sized pictures in src/catalog/media.
   Run it again after the Figma deck changes and catalog.json is read out again. The words are used exactly as they are. */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const deck = JSON.parse(readFileSync("content/catalog/catalog.json", "utf8")).slides;
const S = Object.fromEntries(deck.map(s => [s.index, s]));
const MEDIA = "src/catalog/media/";

/* A picture's name in src/catalog/media. Pictures already in docs/catalog-captures were made web-sized before; the rest
   are made here. GIFs became short films. */
function media(img) {
  if (img.localMatch) {
    const rel = img.localMatch.replace(/^docs\/catalog-captures\//, "").replace(/\//g, "--");
    const name = rel.endsWith(".gif") ? rel.replace(/\.gif$/, ".mp4") : rel.replace(/\.(png|jpe?g)$/i, ".webp");
    if (!existsSync(MEDIA + name)) console.warn("missing media", name);
    return name;
  }
  const src = "content/catalog/" + img.file, name = "img--" + img.file.replace(/^img\//, "").replace(/\.(png|jpe?g|gif)$/i, img.file.endsWith(".gif") ? ".mp4" : ".webp");
  if (!existsSync(MEDIA + name)) {
    if (src.endsWith(".gif")) execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", src, "-movflags", "+faststart", "-pix_fmt", "yuv420p", "-vf", "scale='min(1600,iw)':-2,pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-crf", "24", "-an", MEDIA + name]);
    else execFileSync("cwebp", ["-quiet", "-q", "80", "-resize", "1600", "0", src, "-o", MEDIA + name]);
  }
  return name;
}
const pics = s => (s.images ?? []).filter(i => !i.hidden && !i.stillBehindGif).map(i => ({ src: media(i), caption: [i.captionTitle, i.caption].filter(Boolean).join(" · ") || undefined }));
/* A section page's background in Figma is only a backdrop, so the web page has none (Lilith, 14 December 2026). */
const cover = () => undefined;

/* One slide, kept close to the deck: its kind decides how the page lays it out. */
const slide = s => ({
  kind: "slide", type: s.kind, title: s.title ?? undefined, lead: s.lead ?? undefined, leadLabel: s.leadLabel ?? undefined,
  body: s.body?.length ? s.body : undefined, labels: s.labels?.length ? s.labels : undefined,
  items: s.items?.length ? s.items.map(({ label, text, tag, meta, parts, notes, cells, sky, ink, columns }) => ({ label, text, tag, meta, parts, notes, cells, sky, ink, columns })) : undefined,
  figs: pics(s), links: s.links?.length ? s.links : undefined, notes: s.notes ?? undefined, sketch: s.sketchAnnotations ?? undefined,
});
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => S[a + i]).filter(Boolean);
const section = (n, rest) => ({ intro: S[n].lead ?? undefined, cover: cover(S[n]), blocks: rest });

/* The sources: the five texts stand on the shelf, each opening to its reading note. */
const flip = a => a.includes(",") ? a.split(",").map(x => x.trim()).reverse().join(" ") : a;
const books = S[6].items.filter(i => i.label === "Texts").map(t => {
  const n = S[t.notesSlide];
  return {
    title: t.title, author: flip(t.author), year: t.year, publisher: t.publisher, place: t.place, container: t.container, cite: t.text,
    kind: t.container ? "essay" : "book", noteLabel: n?.leadLabel, note: n?.lead ? [n.lead] : [], quotes: (n?.items ?? []).map(q => q.text),
    figs: n ? pics(n) : [],
  };
});
const others = S[6].items.filter(i => i.label !== "Texts");
const byLabel = l => others.filter(i => i.label === l).map(i => i.text);

const tabs = [
  { id: "verb", label: "Verb", number: "1", heading: "encounter.", intro: S[1].body?.[0], cover: media(S[1].images[0]), blocks: [slide(S[2])] },
  { id: "proposal", label: "Proposal", number: "2", heading: "Proposal", ...section(3, [slide(S[4])]) },
  { id: "resources", label: "Resources", number: "3", heading: "Resources", intro: S[5].lead ?? undefined, ...{ blocks: [
    { kind: "shelf" },
    { kind: "slide", type: "references", title: "Projects referenced", items: byLabel("Projects referenced").map(text => ({ text })), figs: [] },
    { kind: "slide", type: "references", title: "Typefaces", items: byLabel("Typefaces").map(text => ({ text })), figs: [] },
  ] } },
  { id: "research", label: "Visual research", number: "4", heading: "Visual research", ...section(12, range(13, 24).map(slide)) },
  { id: "typography", label: "Typography", number: "5", heading: "Typography", ...section(25, range(26, 33).map(slide)) },
  { id: "drawings", label: "Drawings", number: "6", heading: "Drawings", ...section(34, range(35, 36).map(slide)) },
  { id: "builds", label: "Builds", number: "7", heading: "Builds", ...section(37, range(38, 49).map(slide)) },
  { id: "garden", label: "The garden", number: "7", heading: "The garden", intro: S[50].items?.[0]?.text, blocks: [{ kind: "screens" }, ...range(50, 60).map(slide)] },
  { id: "lessons", label: "Lessons", number: "8", heading: "Lessons learned", blocks: [slide(S[61])] },
];

/* Lilith's changes on the web page that the Figma deck doesn't have (14 December 2026): in "Later references" the
   sheet of garden windows is taken out and three images she added (kept in content/catalog/added) go in. */
for (const t of tabs) for (const b of t.blocks) if (b.title?.startsWith("Later references")) {
  b.figs = b.figs.filter(f => f.src !== "img--slide24-2.webp");
  for (const f of ["ref--chair-garden.webp", "ref--incantamento.webp", "ref--chair-branch.webp"]) {
    copyFileSync("content/catalog/added/" + f, "src/catalog/media/" + f);
    b.figs.push({ src: f });
  }
}

writeFileSync("src/catalog/data.json", JSON.stringify({ tabs, books }, null, 1));
console.log("tabs", tabs.length, "books", books.length);

// Then record the pictures' sizes, so the page holds their space before they load.
await import("./catalog-sizes.mjs");
