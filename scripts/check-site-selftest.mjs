// Self-test for scripts/check-site.mjs: seeds one contradiction at a time into a fresh copy of the built site and
// confirms the check fails on each, naming the seeded file, and passes on an unseeded copy.
//
// Usage: node scripts/check-site-selftest.mjs [built-site-folder]   (default: _site; build it first)
// The copies go to the system temp folder and are removed afterwards. Text files are copied; other files are
// hard-linked (and copied where links are not possible), since no seed touches them.
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdtempSync, mkdirSync, copyFileSync, linkSync, renameSync, rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CHECK = join(dirname(fileURLToPath(import.meta.url)), "check-site.mjs");
const site = resolve(process.argv[2] || "_site");
if (!existsSync(site) || !statSync(site).isDirectory()) {
  console.error(`self-test: no built site at ${site}; run node scripts/pages-build.mjs first or pass a folder`);
  process.exit(2);
}

const TEXT = /\.(html?|js|mjs|cjs|json|txt|md|xml|css)$|(^|\/)_(redirects|headers)$/i;
function walk(root, rel = "") {
  return readdirSync(join(root, rel), { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? walk(root, r) : [r];
  });
}
const files = walk(site);
function freshCopy() {
  const dir = mkdtempSync(join(tmpdir(), "site-check-"));
  for (const f of files) {
    const to = join(dir, f);
    mkdirSync(dirname(to), { recursive: true });
    if (TEXT.test(f)) copyFileSync(join(site, f), to);
    else {
      try { linkSync(join(site, f), to); } catch { copyFileSync(join(site, f), to); }
    }
  }
  return dir;
}
function edit(dir, file, fn) {
  const p = join(dir, file);
  const before = readFileSync(p, "utf8");
  const after = fn(before);
  if (after === before) throw new Error(`seed did not change ${file}`);
  writeFileSync(p, after);
}
const replaceFirst = (from, to) => (s) => {
  if (!s.includes(from)) throw new Error(`"${from}" not found`);
  return s.replace(from, to);
};
const addToPage = (html) => (s) => {
  const at = s.includes("</main>") ? "</main>" : "</body>";
  if (!s.includes(at)) throw new Error("no </main> or </body>");
  return s.replace(at, `${html}\n${at}`);
};
const addToSitemap = (loc) => replaceFirst("</urlset>", `  <url><loc>${loc}</loc></url>\n</urlset>`);

const CASES = [
  { name: "wrong price on a page", file: "pricing.html", rule: "price", seed: (d) => edit(d, "pricing.html", replaceFirst("$4,950", "$4,590")) },
  { name: "wrong price in the knowledge base", file: "functions/api/_kb.js", rule: "price", seed: (d) => edit(d, "functions/api/_kb.js", replaceFirst("$4,950", "$4,590")) },
  { name: "second credit statement: another period", file: "services/snapshot.html", rule: "credit", seed: (d) => edit(d, "services/snapshot.html", addToPage("<p>The Snapshot fee is credited when you continue within 90 days.</p>")) },
  { name: "second credit statement: no credit against Managed", file: "about.html", rule: "credit", seed: (d) => edit(d, "about.html", addToPage("<p>The Snapshot fee is not credited against Managed by 3HUE.</p>")) },
  { name: "link to a retired address", file: "contact.html", rule: "link", seed: (d) => edit(d, "contact.html", addToPage('<p><a href="/services/isg-managed-programs">Managed programs</a></p>')) },
  { name: "absolute link to a retired address", file: "partner-program.html", rule: "link", seed: (d) => edit(d, "partner-program.html", addToPage('<p><a href="https://3hue.net/offers/insider-and-vciso-intro.html">Intro</a></p>')) },
  { name: "sitemap URL in its .html form", file: "sitemap.xml", rule: "sitemap", seed: (d) => edit(d, "sitemap.xml", addToSitemap("https://3hue.net/pricing.html")) },
  { name: "sitemap URL that is a retired address", file: "sitemap.xml", rule: "sitemap", seed: (d) => edit(d, "sitemap.xml", addToSitemap("https://3hue.net/ai-advisory/ai-snapshot")) },
  { name: "price engine copies out of step", file: "functions/pricing/_engine.js", rule: "copies", seed: (d) => edit(d, "functions/pricing/_engine.js", (s) => { const i = s.search(/[A-Za-z]/); const c = s[i]; return s.slice(0, i) + (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()) + s.slice(i + 1); }) },
  { name: "missing source: the price engine", file: "assets/js/pricing-engine.js", rule: "source", seed: (d) => renameSync(join(d, "assets/js/pricing-engine.js"), join(d, "assets/js/pricing-engine.js.renamed")) },
  { name: "no seed", pass: true },
];

let good = 0;
for (const c of CASES) {
  const dir = freshCopy();
  let line = "", ok = false, status = null;
  try {
    if (c.seed) c.seed(dir);
    const r = spawnSync(process.execPath, [CHECK, dir], { encoding: "utf8" });
    status = r.status;
    const out = (r.stdout || "") + (r.stderr || "");
    const summary = out.trim().split("\n").filter((l) => l.startsWith("site check:")).pop() || out.trim().split("\n").pop();
    if (c.pass) {
      ok = status === 0;
      line = summary;
    } else {
      const hit = out.split("\n").find((l) => l.startsWith(`FAIL  ${c.rule.padEnd(7)}  ${c.file}`) && /^ ?[:\s]/.test(l.slice(`FAIL  ${c.rule.padEnd(7)}  ${c.file}`.length)));
      ok = status !== 0 && !!hit;
      line = (hit || "(no finding names the seeded file)") + "\n      " + summary;
    }
  } catch (e) {
    line = `seed could not be applied: ${e.message}`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  if (ok) good++;
  console.log(`${ok ? "ok    " : "NOT OK"}  ${c.name}: exit ${status}${c.pass ? "" : `, expected non-zero`}\n      ${line}`);
}
console.log(`self-test: ${good} of ${CASES.length} cases behaved as expected`);
process.exitCode = good === CASES.length ? 0 : 1;
