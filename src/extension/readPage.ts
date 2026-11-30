/* Reads the page you are on: its title, where it is, and its main text. Nothing leaves the browser here;
   this is what the perspective search will be given in the next milestone. */
import { PAGE_PARA_MIN_CHARS, PAGE_TEXT_MAX_CHARS } from "../config";
import type { PageInfo } from "../host";

const meta = (name: string) =>
  document.querySelector<HTMLMetaElement>(`meta[property="${name}"], meta[name="${name}"]`)?.content?.trim() || "";

const SKIP = "nav, header, footer, aside, form, figure, script, style, noscript, [aria-hidden='true'], [role='navigation'], [role='complementary']";

export function readPage(): PageInfo {
  const title = meta("og:title") || document.title.trim() || location.hostname;
  const site = meta("og:site_name") || location.hostname.replace(/^www\./, "");
  const url = document.querySelector<HTMLLinkElement>("link[rel='canonical']")?.href || location.href;

  /* The article if the page marks one; otherwise whichever part of the page holds the most paragraph text. */
  const places = [...document.querySelectorAll<HTMLElement>("article, main, [role='main']"), document.body];
  let best: string[] = [], bestLength = 0;
  for (const place of places) {
    const paras: string[] = [];
    let length = 0;
    for (const el of place.querySelectorAll<HTMLElement>("p, h1, h2, h3, blockquote, li")) {
      if (el.closest(SKIP)) continue;
      const t = (el.innerText || "").replace(/\s+/g, " ").trim();
      const heading = /^H\d$/.test(el.tagName);
      if (!t || (!heading && t.length < PAGE_PARA_MIN_CHARS)) continue;
      if (paras[paras.length - 1] === t) continue;
      paras.push(t); length += t.length;
    }
    /* A marked article wins unless it is nearly empty. */
    if (length > bestLength * (place === document.body ? 2 : 1)) { best = paras; bestLength = length; }
  }
  const text = best.join("\n\n").slice(0, PAGE_TEXT_MAX_CHARS);
  return { title, site, url, text, words: text ? text.split(/\s+/).length : 0 };
}
