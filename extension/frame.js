/* Shows one real web page inside the field. It lives in the extension's own frame, so the rules of the
   page you started from can't forbid it. The page shown is looked at, not used: it can run its own scripts
   to draw itself, but it cannot move the tab, open windows or send forms. */
const url = decodeURIComponent(location.hash.slice(1));
if (/^https:\/\//.test(url)) {
  const f = document.createElement("iframe");
  f.setAttribute("sandbox", "allow-scripts allow-same-origin");
  f.setAttribute("referrerpolicy", "no-referrer");
  f.setAttribute("tabindex", "-1");
  f.src = url;
  document.body.append(f);
}
