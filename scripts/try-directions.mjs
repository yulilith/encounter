/* Tries the LLM side of Encounter on real pages, outside the browser, and prints what came back so it can be read critically:
   the four directions for a page, then the pages found along each direction and in each corner, with their publications,
   whether each address really answers, and how many searches and tokens each place took.

   It builds src/extension/llm.ts as it is now, so it always tests the prompts and constants in the working tree.

   Needs a real key in the environment. It is never written anywhere:
     read -s ANTHROPIC_API_KEY && export ANTHROPIC_API_KEY
     node scripts/try-directions.mjs https://en.wikipedia.org/wiki/Rent_regulation

   Arguments: any number of page addresses, or .json files saved by an earlier run (or written by hand as
   {"title","site","url","text"}), so the same page text can be tried again after a change.
     --out <folder>     where to save each run as JSON (default node_modules/.cache/try-directions/<time>)
     --only-directions  stop after the directions; no searching
     --places up,left   only search these places (default: all four directions and four corners)
     --walk <n>         carry each path on n times past its first pages, the way the field does as you near a path's end
     --no-check         don't visit the found addresses to see that they answer
     --src <folder>     build from the src/ tree inside this folder instead of the project's own (to compare with a saved copy)

   A full run on one page is one directions call and eight searches-with-reading; it costs real money (see the totals it prints). */
import { build } from "vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const has = name => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const outDir = path.resolve(flag("--out") ?? path.join(root, "node_modules/.cache/try-directions", new Date().toISOString().replace(/[:.]/g, "-")));
const onlyPlaces = flag("--places")?.split(",");
const walkOn = Number(flag("--walk") ?? 0);
const srcRoot = path.resolve(flag("--src") ?? root);
const onlyDirections = has("--only-directions"), noCheck = has("--no-check");
const key = process.env.ANTHROPIC_API_KEY;
if (!args.length) { console.error("give at least one page address or saved .json file"); process.exit(2); }
if (!key) { console.error("ANTHROPIC_API_KEY is not set in this shell.\n  read -s ANTHROPIC_API_KEY && export ANTHROPIC_API_KEY"); process.exit(2); }

/* ---------- Build the LLM module and the constants it runs with ---------- */
const libDir = path.join(root, "node_modules/.cache/try-directions-lib", srcRoot === root ? "now" : path.basename(srcRoot));
const lib = async (entry, name) => {
  await build({
    root, logLevel: "silent", configFile: false,
    build: { outDir: libDir, emptyOutDir: false, minify: false, lib: { entry: path.join(srcRoot, entry), formats: ["es"], fileName: name }, rollupOptions: { external: [/^@anthropic-ai\//] } },
  });
  return import(pathToFileURL(path.join(libDir, name + ".js")).href + "?" + Date.now());
};
const { askDirections, askArticles } = await lib("src/extension/llm.ts", "llm");
const config = await lib("src/config.ts", "config");
const { DIRS, CORNERS, OPPOSITE, PLACES } = await lib("src/directions/types.ts", "types");

/* ---------- Reading a page roughly the way the extension does: its title, and its paragraphs ---------- */
/* Some sites turn away anything that isn't a browser and others turn away anything pretending to be one, so both are tried. */
const AGENTS = ["EncounterEval/0.1 (course project; evaluation script)", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"];
async function get(url, signal) {
  let res;
  for (const agent of AGENTS) { res = await fetch(url, { headers: { "user-agent": agent, accept: "text/html" }, redirect: "follow", signal }); if (res.ok) break; await res.body?.cancel(); }
  return res;
}
const unescape = s => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&[a-z]+;/g, " ");
const strip = html => unescape(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

async function readPage(url) {
  const res = await get(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const html = (await res.text()).replace(/<(script|style|noscript|svg|nav|footer|header|aside|form)\b[\s\S]*?<\/\1>/gi, " ");
  const title = strip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") || url;
  const paras = [...html.matchAll(/<(p|li|h1|h2|h3|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => strip(m[2])).filter(t => t.length >= (config.PAGE_PARA_MIN_CHARS ?? 40));
  const text = (paras.length ? paras.join("\n\n") : strip(html)).slice(0, config.PAGE_TEXT_MAX_CHARS ?? 20000);
  return { title, site: new URL(url).hostname.replace(/^www\./, ""), url, text };
}

/* ---------- Checks that don't need a model ---------- */
const publication = url => { try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return "?"; } };
const looksLikeIndex = url => { try { const u = new URL(url); return u.pathname === "/" || /\/(tag|tags|topic|topics|category|search|author)\//.test(u.pathname); } catch { return true; } };
async function answers(url) {
  try { const r = await get(url, AbortSignal.timeout(15000)); await r.body?.cancel(); return r.status; }
  catch (e) { return e.name === "TimeoutError" ? "timeout" : "unreachable"; }
}
async function pool(jobs, width) {
  const out = new Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}

/* ---------- One page ---------- */
const settings = Object.fromEntries(["LLM_MODEL", "LLM_EFFORT", "SEARCH_EFFORT", "SEARCH_MAX_USES", "SEARCH_MAX_CONTINUES", "ARTICLE_STEPS", "CORNER_STEPS"].filter(k => k in config).map(k => [k, config[k]]));
console.log("settings:", JSON.stringify(settings), "\nsaving to:", outDir, "\n");
fs.mkdirSync(outDir, { recursive: true });
const grand = { searches: 0, tokensIn: 0, tokensOut: 0, seconds: 0 };

for (const arg of args) {
  const page = arg.endsWith(".json") ? (j => j.page ?? j)(JSON.parse(fs.readFileSync(arg, "utf8"))) : await readPage(arg);
  console.log("=".repeat(100) + `\n${page.title}\n${page.url}   (${page.text.length} characters of text)\n`);
  const t0 = Date.now();
  const directions = await askDirections(key, page);
  console.log(`subject: ${directions.subject}`);
  for (const [k, v] of Object.entries(directions)) if (typeof v === "string" && k !== "subject") console.log(`${k}: ${v}`);
  for (const d of DIRS) console.log(`  ${d.padEnd(6)} "${directions[d].label}": ${directions[d].lean}`);
  console.log(`  (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`);
  const run = { settings, page, directions, places: {} };

  if (!onlyDirections) {
    const places = PLACES.filter(p => !onlyPlaces || onlyPlaces.includes(p));
    const results = await pool(places.map(place => async () => {
      const [a, b] = place in CORNERS ? CORNERS[place] : [place];
      const started = Date.now();
      try {
        const look = (count, already) => askArticles(key, page, place, directions.subject, directions[a], directions[OPPOSITE[a]], count,
          b && directions[b], b && directions[OPPOSITE[b]], already);
        const found = await look(b ? config.CORNER_STEPS : config.ARTICLE_STEPS, []);
        /* Walking on: each further look is told what already lies on the path, and its pages are added after them. */
        found.stretches = [found.articles.length];
        for (let n = 0; n < walkOn && found.stretches.at(-1); n++) {
          const more = await look(config.PATH_EXTEND_STEPS ?? 2, found.articles.map(x => ({ url: x.url, title: x.title })));
          found.articles.push(...more.articles); found.stretches.push(more.articles.length);
          found.searches += more.searches; found.seen += more.seen; found.offered += more.offered;
          if (found.tokens && more.tokens) { found.tokens.in += more.tokens.in; found.tokens.out += more.tokens.out; }
          found.dropped = [...(found.dropped ?? []), ...(more.dropped ?? [])];
        }
        const status = noCheck ? [] : await Promise.all(found.articles.map(x => answers(x.url)));
        return { place, found, status, seconds: (Date.now() - started) / 1000 };
      } catch (err) { return { place, error: String(err?.message ?? err), seconds: (Date.now() - started) / 1000 }; }
    }), 4);

    const everywhere = new Map();
    for (const r of results) {
      const [a, b] = r.place in CORNERS ? CORNERS[r.place] : [r.place];
      console.log(`${r.place.toUpperCase()}  "${directions[a].label}"${b ? ` + "${directions[b].label}"` : ""}`);
      run.places[r.place] = r;
      if (r.error) { console.log(`  FAILED: ${r.error}\n`); continue; }
      const f = r.found, here = new Map();
      f.articles.forEach((x, i) => {
        const pub = publication(x.url);
        here.set(pub, (here.get(pub) ?? 0) + 1);
        everywhere.set(pub, [...(everywhere.get(pub) ?? []), r.place]);
        console.log(`  ${i + 1}. [${pub}] ${x.title}\n     ${x.url}${noCheck ? "" : `  (${r.status[i]})`}${looksLikeIndex(x.url) ? "  ! looks like an index or home page" : ""}`);
        for (const [k, v] of Object.entries(x)) if (!["url", "title"].includes(k) && v) console.log(`     ${k}: ${v}`);
      });
      if (walkOn) console.log(`  pages found per stretch of the path: ${f.stretches.join(", then ")}`);
      const repeats = [...here].filter(([, n]) => n > 1).map(([p]) => p);
      if (repeats.length) console.log(`  ! publication repeated within this place: ${repeats.join(", ")}`);
      if (f.dropped?.length) console.log(`  dropped: ${f.dropped.map(d => `${d.url} (${d.why})`).join("; ")}`);
      console.log(`  searches ${f.searches} · addresses seen ${f.seen} · offered ${f.offered} · kept ${f.articles.length} · stop ${f.stop}` +
        (f.tokens ? ` · tokens in ${f.tokens.in} out ${f.tokens.out}` : "") + ` · ${r.seconds.toFixed(0)}s\n`);
      grand.searches += f.searches; grand.tokensIn += f.tokens?.in ?? 0; grand.tokensOut += f.tokens?.out ?? 0;
    }
    const across = [...everywhere].filter(([, where]) => where.length > 1);
    const kept = results.reduce((n, r) => n + (r.found?.articles.length ?? 0), 0);
    const searches = results.reduce((n, r) => n + (r.found?.searches ?? 0), 0);
    console.log(`this page: ${kept} pages kept from ${everywhere.size} publications, ${searches} searches, ${((Date.now() - t0) / 1000).toFixed(0)}s start to finish`);
    console.log(across.length ? "publications used more than once on this page:\n" + across.map(([p, w]) => `  ${p}: ${w.join(", ")}`).join("\n") : "no publication used twice on this page");
    console.log();
  }
  grand.seconds += (Date.now() - t0) / 1000;
  const slug = (publication(page.url) + new URL(page.url).pathname).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 80);
  fs.writeFileSync(path.join(outDir, slug + ".json"), JSON.stringify(run, null, 2));
}
console.log("=".repeat(100) + `\nall pages: ${grand.searches} searches` + (grand.tokensIn ? `, ${grand.tokensIn} tokens in, ${grand.tokensOut} tokens out (search-and-read calls only)` : "") + `, ${grand.seconds.toFixed(0)}s`);
