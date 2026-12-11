// Checks that every page in content/friends.json answers, and prints each page's own title beside the one written down.
import fs from "node:fs";
const { friends } = JSON.parse(fs.readFileSync(new URL("../content/friends.json", import.meta.url)));
const all = Object.entries(friends).flatMap(([who, f]) => f.things.map(t => [who, ...t]));
let bad = 0;
const one = async ([who, url, title]) => {
  try {
    const r = await fetch(url, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (link check)" }, signal: AbortSignal.timeout(25000) });
    const html = r.ok ? await r.text() : "", page = (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").trim().slice(0, 70);
    const moved = r.url !== url ? ` -> ${r.url}` : "";
    if (!r.ok) bad++;
    console.log(`${r.ok ? "ok " : "BAD"} ${r.status} ${who} | ${title} | ${page}${moved}`);
  } catch (e) { bad++; console.log(`BAD --- ${who} | ${title} | ${e.message}`); }
};
for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(one));
console.log(`${all.length} pages, ${bad} bad`); process.exit(bad ? 1 : 0);
