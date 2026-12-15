/* Builds the Chrome extension and zips it for a GitHub release: release/encounter-extension-<version>.zip.
   The zip holds dist-extension/ as it is, so it can be unzipped and loaded with "Load unpacked" in chrome://extensions.
   No API key is in it: the old field's key is typed into the extension's settings page and stays in that browser. */
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, existsSync } from "node:fs";

const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", ...opts });
run("npm run build:extension");
const { version } = JSON.parse(readFileSync("dist-extension/manifest.json", "utf8"));
mkdirSync("release", { recursive: true });
const out = `release/encounter-extension-${version}.zip`;
if (existsSync(out)) rmSync(out);
run(`zip -rq -X ../${out} . -x '.DS_Store' '*/.DS_Store'`, { cwd: "dist-extension" });
console.log(`\nwrote ${out}`);
