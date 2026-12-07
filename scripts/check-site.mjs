// Consistency check for the built site. `scripts/pages-build.mjs` runs it on _site after copying, so a build that
// contradicts the site's own price list or terms fails, and Cloudflare Pages does not deploy it.
//
// Usage: node scripts/check-site.mjs [built-site-folder]   (default: _site in the current folder)
//
// It reads its references at run time and fails, never passes, when it cannot find or read one:
//   - prices and the Snapshot credit: CATALOG in the price engine named in scripts/MAINTENANCE.md, section 1;
//   - retired addresses: _redirects, and the SKIP_DIRS and SKIP_PATHS of scripts/pages-build.mjs;
//   - the copies to keep in step: scripts/MAINTENANCE.md, sections 1, 2, 4 and 6.
// Rules (FAIL stops the build; WARN is listed only):
//   price    a dollar figure that is not a CATALOG figure, anywhere but the rate card (see NOT_PRICES)
//   credit   a statement that gives the Snapshot credit other terms than CATALOG.snapshot.credit
//   link     an href, src or action that points to a _redirects source or to a page the build leaves out;
//            WARN for an .html form, a trailing-slash redirect or a file that does not exist
//   sitemap  an entry not on https://3hue.net/, or whose path is not served directly
//   copies   the two engine copies, the two quote-page copies, the shared header and footer, the cache tokens
//   source   a reference the check could not find or read
// Node built-ins only.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const ORIGIN = "https://3hue.net";
const RATE_CARD = "pricing/rate-card.html"; // the one page that may also state prices CATALOG does not hold

// Dollar figures that are not prices. Each entry names its file and says why; nothing else is exempt.
const NOT_PRICES = [
  { file: "services/hipaa.html", figures: ["$2,190,294", "$1M", "$103K", "$245K", "$450K"], reason: "HIPAA civil penalty and settlement figures cited from public enforcement records" },
  { file: "partner-portal/referral.html", figures: ["$50K", "$1M"], reason: "the referral commission cap and the contract value it applies to, set by the Referral Partner Agreement" },
  { file: "assets/docs/3HUE-Referral-Partner-Agreement.txt", figures: "all", reason: "the text of a contract document, governed by the agreement itself" },
  { file: "experience/js/tour/ask.js", figures: ["$1"], reason: "a regular-expression back-reference in code" },
];

const TEXT_EXT = /\.(html?|js|mjs|cjs|json|txt|md|xml)$/i;
const BLOCK = new Set("address article aside blockquote body br button dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hr html label legend li main nav ol optgroup option p pre section select summary table tbody td tfoot th thead title tr ul".split(" "));
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rarr: "→", larr: "←", middot: "·", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", dollar: "$", copy: "©", reg: "®", trade: "™", times: "×", bull: "•" };
const NUM_WORDS = { seven: 7, ten: 10, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30, "forty-five": 45, sixty: 60, ninety: 90 };

export function checkSite(siteArg = "_site", { log = console.log } = {}) {
  const t0 = Date.now();
  const site = resolve(siteArg);
  const out = { failures: 0, warnings: 0 };
  const findings = [];
  const fail = (rule, where, found, expected) => findings.push({ level: "FAIL", rule, where, found, expected });
  const warn = (rule, where, found, expected) => findings.push({ level: "WARN", rule, where, found, expected });
  const stats = {};

  if (!existsSync(site) || !statSync(site).isDirectory()) {
    log(`FAIL  source   ${siteArg}  found no built site folder; expected the output of node scripts/pages-build.mjs`);
    log("site check: 1 failure, 0 warnings");
    return { failures: 1, warnings: 0 };
  }

  // ---------- the built site ----------
  const files = walk(site);
  const fileSet = new Set(files);
  const cache = new Map();
  const read = (rel) => {
    if (!cache.has(rel)) cache.set(rel, fileSet.has(rel) ? readFileSync(join(site, rel), "utf8") : null);
    return cache.get(rel);
  };
  const html = files.filter((f) => /\.html?$/i.test(f));
  const fnJs = files.filter((f) => f.startsWith("functions/") && /\.(js|mjs)$/.test(f));
  stats.files = files.length;
  stats.pages = html.length;

  // ---------- references ----------
  const maint = readSource(join(HERE, "MAINTENANCE.md"), "scripts/MAINTENANCE.md", fail);
  const sections = maint ? splitSections(maint) : {};
  const pathsIn = (n) => [...(sections[n] || "").matchAll(/`([^`\s]+\.(?:js|mjs))`/g)].map((m) => m[1]);
  const enginePair = pathsIn(1).slice(0, 2);
  const quotePair = pathsIn(6).slice(0, 2);
  if (maint && enginePair.length < 2) fail("source", "scripts/MAINTENANCE.md", "no two price engine copies in section 1", "two backticked .js paths there");
  if (maint && quotePair.length < 2) fail("source", "scripts/MAINTENANCE.md", "no two quote-page copies in section 6", "two backticked .js paths there");
  const s2 = sections[2] || "";
  const sharedCss = [...s2.matchAll(/`(\/[^`\s]+\.css)`/g)].map((m) => m[1]); // site.css, and chrome.css for the Client Vision pages
  const shellFiles = [...s2.matchAll(/`([^`\s/][^`\s]*\.js)`/g)].map((m) => m[1]); // functions/pricing/_shell.js
  const headerTag = (s2.match(/`(<header\b[^`]*>)`/) || [])[1];
  const footerTag = (s2.match(/`(<footer\b[^`]*>)`/) || [])[1];
  if (maint && !(sharedCss.length && headerTag && footerTag)) fail("source", "scripts/MAINTENANCE.md", "no shared stylesheet, header and footer in section 2", "a backticked /…css path, <header …> and <footer …> there");

  let catalog = null;
  const engineFile = enginePair[0];
  if (engineFile) {
    const rel = engineFile.replace(/^\//, "");
    const src = read(rel);
    if (src == null) fail("source", rel, "no readable file", "the price engine that holds CATALOG (scripts/MAINTENANCE.md, section 1)");
    else {
      try {
        catalog = extractCatalog(src);
      } catch (e) {
        fail("source", rel, `no readable CATALOG (${e.message})`, "export const CATALOG = { … }");
      }
    }
  }
  const prices = new Set();
  let credit = null;
  if (catalog) {
    collectNumbers(catalog, prices);
    stats.catalogFigures = prices.size;
    credit = creditTerms(catalog, (found, expected) => fail("source", engineFile.replace(/^\//, ""), found, expected));
  }

  const redirectsSrc = read("_redirects");
  if (redirectsSrc == null) fail("source", "_redirects", "no readable file", "_redirects, which lists the retired addresses");
  const redirectRules = (redirectsSrc || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/)[0]);
  const isRedirectSource = (p) => redirectRules.some((s) => matchRule(s, p));

  const buildSrc = readSource(join(HERE, "pages-build.mjs"), "scripts/pages-build.mjs", fail);
  const skipDirs = buildSrc ? readSet(buildSrc, "SKIP_DIRS") : null;
  const skipPaths = buildSrc ? readSet(buildSrc, "SKIP_PATHS") : null;
  if (buildSrc && !(skipDirs && skipPaths)) fail("source", "scripts/pages-build.mjs", "no readable SKIP_DIRS and SKIP_PATHS", 'const SKIP_DIRS = new Set([...]) and const SKIP_PATHS = new Set([...])');
  const isLeftOut = (p) => {
    const segs = p.split("/").filter(Boolean);
    if (skipDirs && segs.some((s) => skipDirs.has(s))) return true;
    if (!skipPaths) return false;
    const rel = p.replace(/^\//, "");
    if (!rel) return false;
    return [rel, rel + ".html", rel.endsWith("/") ? rel + "index.html" : rel + "/index.html"].some((c) => skipPaths.has(c));
  };

  const sitemap = read("sitemap.xml");
  if (sitemap == null) fail("source", "sitemap.xml", "no readable file", "the sitemap");

  // Pages Functions routes, so a link to /api/contact or /pricing/for/<id> counts as served.
  const routes = fnJs
    .map((f) => f.slice("functions".length).replace(/\.(js|mjs)$/, ""))
    .filter((r) => !r.split("/").some((s) => s.startsWith("_")))
    .map((r) => new RegExp("^" + r.replace(/\/index$/, "/?").split("/").map((s) => (/^\[\[.+\]\]$/.test(s) ? ".*" : /^\[.+\]$/.test(s) ? "[^/]+" : escRe(s))).join("/") + "/?$"));
  const served = (p) => {
    // how Cloudflare Pages answers a path: "ok", or why it is not served directly
    if (routes.some((r) => r.test(p))) return { kind: "ok" };
    const rel = p.replace(/^\//, "");
    if (/\.html?$/i.test(rel)) return fileSet.has(rel) ? { kind: "html", to: "/" + rel.replace(/(^|\/)index\.html?$/i, "$1").replace(/\.html?$/i, "") } : { kind: "missing" };
    if (rel === "" || rel.endsWith("/")) {
      if (fileSet.has(rel + "index.html")) return { kind: "ok" };
      if (rel && fileSet.has(rel.slice(0, -1) + ".html")) return { kind: "slash", to: "/" + rel.slice(0, -1) };
      return { kind: "missing" };
    }
    if (fileSet.has(rel)) return { kind: "ok" };
    if (fileSet.has(rel + ".html")) return { kind: "ok" };
    if (fileSet.has(rel + "/index.html")) return { kind: "slash", to: "/" + rel + "/" };
    return { kind: "missing" };
  };

  // ---------- links ----------
  let linkCount = 0;
  const checkLink = (raw, file, line, base) => {
    const p = internalPath(raw, base);
    if (p == null) return;
    linkCount++;
    const where = `${file}:${line}`;
    if (isRedirectSource(p)) return fail("link", where, `link to ${raw}`, "no link to a retired address (it is a _redirects source)");
    if (isLeftOut(p)) return fail("link", where, `link to ${raw}`, "no link to a page the build leaves out (scripts/pages-build.mjs)");
    const s = served(p);
    if (s.kind === "html") warn("link", where, `link to ${raw}`, `the clean address ${s.to} (the .html form redirects)`);
    else if (s.kind === "slash") warn("link", where, `link to ${raw}`, `${s.to} (the other form redirects)`);
    else if (s.kind === "missing") warn("link", where, `link to ${raw}`, "a file that exists in the built site");
  };
  for (const f of html) {
    const raw = read(f);
    const t = raw.replace(/<!--[\s\S]*?-->/g, blank).replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2\s*>)/gi, (m, a, _t, body, b) => a + blank(body) + b);
    const lines = lineIndex(t);
    for (const tag of t.matchAll(/<[a-zA-Z][\w-]*\b[^>]*>/g)) {
      for (const a of tag[0].matchAll(/\s(href|src|action)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
        const value = decodeEntities(a[2] ?? a[3] ?? a[4]);
        checkLink(value, f, lineAt(lines, tag.index + a.index), ORIGIN + "/" + f);
      }
    }
  }
  for (const f of fnJs) {
    const t = unescapeJs(read(f));
    const lines = lineIndex(t);
    for (const a of t.matchAll(/\s(href|src|action)=\s?(["'])([^"'`<>]*?)\2/g)) {
      if (a[3].includes("${") || !a[3].trim()) continue;
      checkLink(a[3].trim(), f, lineAt(lines, a.index), ORIGIN + "/");
    }
  }
  stats.links = linkCount;

  // ---------- sitemap ----------
  if (sitemap != null) {
    const lines = lineIndex(sitemap);
    let n = 0;
    for (const m of sitemap.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)) {
      n++;
      const loc = decodeEntities(m[1]);
      const where = `sitemap.xml:${lineAt(lines, m.index)}`;
      if (!loc.startsWith(ORIGIN + "/")) { fail("sitemap", where, loc, `an address on ${ORIGIN}/`); continue; }
      let p;
      try { p = decodeURIComponent(new URL(loc).pathname); } catch { fail("sitemap", where, loc, "a valid URL"); continue; }
      if (isRedirectSource(p)) { fail("sitemap", where, loc, "a path that is served directly (it is a _redirects source)"); continue; }
      if (isLeftOut(p)) { fail("sitemap", where, loc, "a path that is served directly (the build leaves it out)"); continue; }
      const s = served(p);
      if (s.kind === "html") fail("sitemap", where, loc, `${ORIGIN}${s.to} (the .html form redirects)`);
      else if (s.kind === "slash") fail("sitemap", where, loc, `${ORIGIN}${s.to} (the other form redirects)`);
      else if (s.kind === "missing") fail("sitemap", where, loc, "a path with a file in the built site");
    }
    stats.sitemap = n;
  }

  // ---------- prices ----------
  if (catalog) {
    const exempt = new Map(NOT_PRICES.map((e) => [e.file, e]));
    let n = 0;
    const isPrice = (v) => prices.has(Math.round(v * 100) / 100);
    for (const f of files.filter((x) => TEXT_EXT.test(x))) {
      let t = read(f);
      if (/\.html?$/i.test(f)) t = t.replace(/<!--[\s\S]*?-->/g, blank).replace(/&(?:#36|#x24|dollar);/gi, (m) => "$" + " ".repeat(m.length - 1)).replace(/&(?:nbsp|#160|#xa0);/gi, (m) => " ".repeat(m.length));
      const lines = lineIndex(t);
      const ex = exempt.get(f);
      for (const m of t.matchAll(/\$[ \t\u00a0]*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:[ \t\u00a0]*(million|thousand|billion)\b|([KkMmBb])(?![A-Za-z]))?/g)) {
        n++;
        const value = figureValue(m);
        if (f === RATE_CARD || isPrice(value)) continue;
        if (ex && (ex.figures === "all" || ex.figures.some((x) => figureValue(x.match(/\$(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?()([KkMmBb])?/)) === value))) continue;
        fail("price", `${f}:${lineAt(lines, m.index)}`, `${m[0].trim()} (${excerpt(t, m.index)})`, `a figure from CATALOG in ${engineFile}`);
      }
      if (/\.html?$/i.test(f)) {
        for (const blk of read(f).matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
          let data;
          try { data = JSON.parse(blk[1]); } catch { warn("price", `${f}:${lineAt(lines, blk.index)}`, "JSON-LD that does not parse", "valid JSON"); continue; }
          for (const [key, v] of ldPrices(data)) {
            n++;
            if (f === RATE_CARD || isPrice(Number(v))) continue;
            fail("price", `${f}:${lineAt(lines, blk.index)}`, `JSON-LD ${key}: ${v}`, `a figure from CATALOG in ${engineFile}`);
          }
        }
      }
    }
    stats.figures = n;
  }

  // ---------- the Snapshot credit ----------
  if (credit) {
    let n = 0;
    const texts = [
      ...html.map((f) => [f, maskHtml(read(f))]),
      ...files.filter((f) => /\.(js|mjs|cjs|json)$/.test(f)).map((f) => [f, unescapeJs(read(f), "\u2029 ")]),
    ];
    for (const [f, t] of texts) {
      const lines = lineIndex(t);
      for (const s of sentences(t)) {
        if (!/\bcredit(?:ed|s|ing)?\b/i.test(s.text) || /\?["'`]?$/.test(s.text)) continue;
        if (!/snapshot|managed|year one|client vision|\bfee\b/i.test(s.text)) continue;
        n++;
        for (const v of creditViolations(s.text, credit)) fail("credit", `${f}:${lineAt(lines, s.start)}`, `"${clip(s.text)}" ${v}`, `the terms of CATALOG.snapshot.credit: "${credit.text}"`);
      }
    }
    stats.creditStatements = n;
  }

  // ---------- copies in step ----------
  if (enginePair.length === 2) {
    const [a, b] = enginePair.map((p) => p.replace(/^\//, ""));
    const A = read(a), B = read(b);
    if (A == null) fail("source", a, "no readable file", "the browser copy of the price engine (scripts/MAINTENANCE.md, section 1)");
    if (B == null) fail("source", b, "no readable file", "the server copy of the price engine (scripts/MAINTENANCE.md, section 1)");
    if (A != null && B != null && A !== B) fail("copies", `${b}:${firstDiffLine(A, B)}`, `a copy that differs from ${a}`, "the two price engine copies byte for byte identical (scripts/MAINTENANCE.md, section 1)");
  }
  if (quotePair.length === 2) {
    const [a, b] = quotePair.map((p) => p.replace(/^\//, ""));
    const A = read(a), B = read(b);
    if (A == null) fail("source", a, "no readable file", "the browser copy of the quote page (scripts/MAINTENANCE.md, section 6)");
    if (B == null) fail("source", b, "no readable file", "the server copy of the quote page (scripts/MAINTENANCE.md, section 6)");
    if (A != null && B != null) {
      const la = A.split("\n"), lb = B.split("\n");
      const spec = (l) => l.replace(/\bfrom\s+(['"])[^'"]*\1/, "from ''");
      if (la.length !== lb.length) fail("copies", b, `${lb.length} lines against ${la.length} in ${a}`, "the two quote-page copies identical except for the import line (scripts/MAINTENANCE.md, section 6)");
      else {
        la.forEach((l, i) => {
          if (l === lb[i]) return;
          if (/^\s*import\b/.test(l) && /^\s*import\b/.test(lb[i]) && spec(l) === spec(lb[i])) return;
          fail("copies", `${b}:${i + 1}`, `a line that differs from ${a}:${i + 1}`, "the two quote-page copies identical except for the import line (scripts/MAINTENANCE.md, section 6)");
        });
      }
    }
  }
  if (sharedCss.length && headerTag && footerTag) {
    // the pages that load a stylesheet named in section 2, and the site chrome the functions wrap their pages in
    const cssRe = new RegExp(`<link\\b[^>]*href=["'](?:${sharedCss.map(escRe).join("|")})(?:\\?[^"']*)?["']`, "i");
    const sources = html.filter((f) => cssRe.test(read(f))).map((f) => [f, read(f)]);
    stats.sharedPages = sources.length;
    if (!sources.length) fail("source", sharedCss.join(", "), "no page in the built site that loads it", "the pages that share the header and footer (scripts/MAINTENANCE.md, section 2)");
    for (const f of shellFiles) {
      const src = read(f);
      if (src == null) { fail("source", f, "no readable file", "the site chrome for pages the functions render (scripts/MAINTENANCE.md, section 2)"); continue; }
      const parts = [...src.matchAll(/^export const \w+ = ("(?:[^"\\\n]|\\.)*");?\s*$/gm)].map((m) => { try { return JSON.parse(m[1]); } catch { return ""; } });
      sources.push([f, parts.join("\n")]);
    }
    for (const [label, open] of [["header", headerTag], ["footer", footerTag]]) {
      // `<header class="site-top">` in the note matches the element with that class, whatever its other attributes
      const [, tag, cls] = open.match(/^<(\w+)(?:\s+class=["']([^"']+)["'])?/);
      const openRe = new RegExp(`<${tag}\\b[^>]*${cls ? `\\bclass=["']${escRe(cls)}["']` : ""}[^>]*>`, "i");
      const variants = new Map();
      for (const [f, raw] of sources) {
        const o = raw.match(openRe);
        const i = o ? o.index : -1;
        const j = i < 0 ? -1 : raw.indexOf(`</${tag}>`, i);
        if (i < 0 || j < 0) { fail("copies", f, `no ${open}…</${tag}>`, `the shared ${label} (scripts/MAINTENANCE.md, section 2)`); continue; }
        const norm = squeeze(raw.slice(i, j));
        if (!variants.has(norm)) variants.set(norm, []);
        variants.get(norm).push([f, lineAt(lineIndex(raw), i)]);
      }
      if (variants.size > 1) {
        const [ref, refPages] = [...variants].sort((x, y) => y[1].length - x[1].length)[0];
        for (const [norm, ps] of variants) {
          if (norm === ref) continue;
          const k = firstDiffIndex(ref, norm);
          for (const [f, line] of ps) fail("copies", `${f}:${line}`, `a ${label} that differs at "…${norm.slice(Math.max(0, k - 40), k + 60)}…"`, `the ${label} on ${refPages.length} other pages, e.g. ${refPages[0][0]}: "…${ref.slice(Math.max(0, k - 40), k + 60)}…"`);
        }
      }
    }
  }
  // cache tokens: each versioned file is loaded with one token everywhere
  const tokens = new Map();
  for (const f of files.filter((x) => /\.(html?|js|mjs|css)$/i.test(x))) {
    const t = f.endsWith(".js") || f.endsWith(".mjs") ? unescapeJs(read(f)) : read(f);
    const lines = lineIndex(t);
    for (const m of t.matchAll(/([^\s"'`()<>=,]+\.(?:css|js|mjs))\?v=([A-Za-z0-9_-]+)/g)) {
      let target;
      try {
        const u = new URL(m[1], ORIGIN + "/" + (f.startsWith("functions/") ? "" : f));
        if (u.origin !== ORIGIN) continue;
        target = decodeURIComponent(u.pathname).replace(/^\//, "");
      } catch { continue; }
      if (!tokens.has(target)) tokens.set(target, new Map());
      const byToken = tokens.get(target);
      if (!byToken.has(m[2])) byToken.set(m[2], []);
      byToken.get(m[2]).push(`${f}:${lineAt(lines, m.index)}`);
    }
  }
  stats.versioned = tokens.size;
  for (const [target, byToken] of tokens) {
    if (byToken.size < 2) continue;
    const list = [...byToken].map(([tok, at]) => `?v=${tok} in ${at.length} place${at.length > 1 ? "s" : ""} (${at.slice(0, 3).join(", ")}${at.length > 3 ? ", …" : ""})`).join("; ");
    fail("copies", target, `${byToken.size} tokens: ${list}`, "one cache token everywhere it is loaded (scripts/MAINTENANCE.md, section 4)");
  }

  // ---------- report ----------
  findings.sort((x, y) => (x.level === y.level ? 0 : x.level === "FAIL" ? -1 : 1));
  for (const x of findings) {
    log(`${x.level}  ${x.rule.padEnd(7)}  ${x.where}  found ${x.found}; expected ${x.expected}`);
    if (x.level === "FAIL") out.failures++;
    else out.warnings++;
  }
  log(`site check: ${out.failures} failure${out.failures === 1 ? "" : "s"}, ${out.warnings} warning${out.warnings === 1 ? "" : "s"} ` +
    `(${stats.files} files, ${stats.pages} HTML pages, ${stats.links ?? 0} internal links, ${stats.sitemap ?? 0} sitemap URLs, ` +
    `${stats.figures ?? 0} dollar figures against ${stats.catalogFigures ?? 0} CATALOG figures, ${stats.creditStatements ?? 0} credit statements, ` +
    `${stats.sharedPages ?? 0} pages and ${shellFiles.length} function shell sharing the header and footer, ${stats.versioned} versioned files; ${Date.now() - t0} ms)`);
  return out;
}

// ---------- helpers ----------
function walk(root, rel = "") {
  const outList = [];
  for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) outList.push(...walk(root, r));
    else outList.push(r);
  }
  return outList;
}
function readSource(path, label, fail) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    fail("source", label, "no readable file", "this file next to scripts/check-site.mjs");
    return null;
  }
}
function splitSections(md) {
  const s = {};
  let cur = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^##\s+(\d+)\./);
    if (h) { cur = Number(h[1]); s[cur] = ""; continue; }
    if (/^#{1,2}\s/.test(line)) { cur = null; continue; }
    if (cur != null) s[cur] += line + "\n";
  }
  return s;
}
function readSet(src, name) {
  const m = src.match(new RegExp(`const ${name} = new Set\\((\\[[\\s\\S]*?\\])\\);`));
  if (!m) return null;
  try { return new Set(JSON.parse(m[1])); } catch { return null; }
}
function extractCatalog(src) {
  const at = src.search(/export\s+const\s+CATALOG\s*=/);
  if (at < 0) throw new Error("no export const CATALOG");
  const start = src.indexOf("{", at);
  if (start < 0) throw new Error("no object after CATALOG =");
  let depth = 0, q = null;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return vm.runInNewContext("(" + src.slice(start, i + 1) + ")", {}, { timeout: 1000 });
  }
  throw new Error("unbalanced braces");
}
function collectNumbers(v, set) {
  if (typeof v === "number" && Number.isFinite(v)) set.add(Math.round(v * 100) / 100);
  else if (v && typeof v === "object") for (const x of Object.values(v)) collectNumbers(x, set);
}
function creditTerms(catalog, bad) {
  const s = catalog.snapshot;
  if (!s || typeof s.credit !== "string" || typeof s.fee !== "number") { bad("no CATALOG.snapshot.credit or CATALOG.snapshot.fee", "the Snapshot's fee and credit terms"); return null; }
  const text = s.credit;
  const period = text.match(/within\s+(\d+)\s+days\s+(?:of|from|after)\s+(?:the\s+)?([^;,.]+)/i);
  const target = text.match(/credited(?:\s+in\s+full)?\s+(?:against|to)\s+(?:year one of\s+)?([^;,.]+?)\s+when\b/i);
  const not = text.match(/not credited (?:against|to) (?:a |an |the )?([^;,.]+)/i);
  if (!period || !target) { bad(`credit terms it cannot read: "${text}"`, 'a credit "against … when you continue within N days of …"'); return null; }
  const startWords = period[2].trim().split(/\s+/);
  return {
    text: text.split(/(?<=\.)\s/)[0],
    fee: s.fee,
    days: Number(period[1]),
    startKey: startWords.slice(-2).join(" ").toLowerCase(), // e.g. "invoice date"
    start: period[2].trim(),
    targetKey: target[1].trim().split(/\s+/)[0].toLowerCase(), // e.g. "managed"
    target: target[1].trim(),
    excludedKey: not ? not[1].trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase() : null, // e.g. "client vision"
  };
}
function creditViolations(s, c) {
  const v = [];
  const STOP = String.raw`(?=\s*[,;:()?!]|\s+(?:when|if|once|within|because|but|and\s+not|so|after)\b|\.(?:\s|$)|$)`;
  for (const m of s.matchAll(/\bwithin\s+([\w-]+)\s+(?:(?:business|calendar|working)\s+)?(days?|weeks?|months?)\b/gi)) {
    const unit = m[2].toLowerCase();
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM_WORDS[m[1].toLowerCase()];
    if (!unit.startsWith("day")) v.push(`gives a period in ${unit}`);
    else if (n !== undefined && n !== c.days) v.push(`gives a period of ${n} days`);
    const from = s.slice(m.index + m[0].length).match(/^\s+(?:of|from|after|following)\s+(?:the\s+)?([^,;:.()]+)/i);
    if (from && !from[1].toLowerCase().includes(c.startKey)) v.push(`counts the period from "${from[1].trim()}"`);
  }
  for (const m of s.matchAll(/\b(\d+)[- ]day\s+(?:window|period|deadline)\b|\bwindow of\s+(\d+)\s+days\b/gi)) {
    const n = Number(m[1] || m[2]);
    if (n !== c.days) v.push(`gives a period of ${n} days`);
  }
  for (const m of s.matchAll(/(\d{1,3})\s?(?:%|percent\b)/gi)) if (Number(m[1]) !== 100) v.push(`credits ${m[0]}`);
  const part = s.match(/\b(half|partial|partially|portion|prorated|pro-rated|pro rata|in part|a share of)\b/i);
  if (part) v.push(`credits part of the fee ("${part[1]}")`);
  if (/\bcredit(?:ed|s)?\s+up\s+to\b/i.test(s)) v.push("credits up to an amount");
  for (const m of s.matchAll(/\$\s*([\d,]+(?:\.\d+)?)\s+(?:(?:is|are|will be|gets|get)\s+)?credited\b|\bcredit(?:ed|s)?\s+(?:of\s+)?\$\s*([\d,]+(?:\.\d+)?)/gi)) {
    const amount = Number((m[1] || m[2]).replace(/,/g, ""));
    if (amount !== c.fee) v.push(`credits $${amount.toLocaleString("en-US")} of the $${c.fee.toLocaleString("en-US")} fee`);
  }
  const ok = (t) => t.toLowerCase().includes(c.targetKey) || /\byear one\b/i.test(t);
  const excluded = (t) => c.excludedKey && t.toLowerCase().includes(c.excludedKey);
  const claim = new RegExp(String.raw`(\b(?:not|never|no)\s+(?:be\s+|been\s+|being\s+)?|\bcannot\s+(?:be\s+)?|n['’]t\s+(?:be\s+|been\s+)?)?\bcredit(?:ed|s)?\b(?:\s+in\s+full)?\s+(?:against|to|toward|towards|for)\s+(.+?)` + STOP, "gi");
  let targeted = false;
  for (const m of s.matchAll(claim)) {
    targeted = true;
    const neg = !!m[1], t = m[2].trim();
    if (neg && !excluded(t)) v.push(`says it is not credited against "${t}"`);
    if (!neg && excluded(t)) v.push(`credits it against "${t}"`);
    if (!neg && !excluded(t) && !ok(t)) v.push(`credits it against "${t}"`);
  }
  for (const m of s.matchAll(new RegExp(String.raw`\b(?:and|but|or)\s+not\s+(?:against|to|toward|towards|for)\s+(.+?)` + STOP, "gi"))) {
    targeted = true;
    if (!excluded(m[1])) v.push(`says it is not credited against "${m[1].trim()}"`);
  }
  if (!targeted && /(\b(?:not|never|no)\s+(?:be\s+)?|\bcannot\s+(?:be\s+)?|n['’]t\s+(?:be\s+)?)credit(?:ed)?\b/i.test(s) && !excluded(s)) v.push("says it is not credited");
  return [...new Set(v)];
}
function matchRule(rule, p) {
  if (rule.includes("*")) return p.startsWith(rule.slice(0, rule.indexOf("*")));
  if (rule.includes("/:")) return new RegExp("^" + rule.split("/").map((s) => (s.startsWith(":") ? "[^/]+" : escRe(s))).join("/") + "$").test(p);
  return rule === p;
}
function internalPath(raw, base) {
  const u0 = (raw || "").trim();
  if (!u0 || u0.startsWith("#") || /^(mailto|tel|sms|javascript|data|blob):/i.test(u0)) return null;
  let u;
  try { u = new URL(u0, base); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/^(www\.)?3hue\.net$/i.test(u.hostname)) return null;
  try { return decodeURIComponent(u.pathname); } catch { return u.pathname; }
}
function figureValue(m) {
  let v = Number(m[1].replace(/,/g, "") + (m[2] || ""));
  const mult = (m[3] || m[4] || "").toLowerCase();
  if (mult === "k" || mult === "thousand") v *= 1e3;
  else if (mult === "m" || mult === "million") v *= 1e6;
  else if (mult === "b" || mult === "billion") v *= 1e9;
  return Math.round(v * 100) / 100;
}
function* ldPrices(v) {
  if (Array.isArray(v)) for (const x of v) yield* ldPrices(x);
  else if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v)) {
      if (/^(price|lowPrice|highPrice|minPrice|maxPrice)$/.test(k) && (typeof x === "number" || typeof x === "string") && x !== "" && Number.isFinite(Number(x))) yield [k, x];
      else yield* ldPrices(x);
    }
}
function maskHtml(raw) {
  // the readable text of a page, at the same offsets as the source, so findings carry line numbers
  let t = raw.replace(/<!--[\s\S]*?-->/g, blank);
  t = t.replace(/(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)|<(style|template|noscript)\b[\s\S]*?<\/\5\s*>/gi, (m, open, attrs, body, close) =>
    open && /application\/ld\+json/i.test(attrs) ? "\u2029" + blank(open).slice(1) + body + blank(close) : blank(m));
  t = t.replace(/<\/?([a-zA-Z][\w-]*)\b[^>]*>/g, (m, tag) => {
    const name = tag.toLowerCase();
    if (name === "meta" && /\b(?:name|property)=["'](?:description|og:description|twitter:description)["']/i.test(m)) {
      const c = m.match(/\bcontent=(["'])([\s\S]*?)\1/i);
      if (c) { const at = c.index + c[0].indexOf(c[2]); return "\u2029" + blank(m.slice(1, at)) + c[2] + blank(m.slice(at + c[2].length)); }
    }
    return BLOCK.has(name) ? "\u2029" + blank(m).slice(1) : blank(m);
  });
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    const c = entity(e);
    return c == null ? m : c + " ".repeat(Math.max(0, m.length - c.length));
  });
}
function entity(e) {
  let c;
  if (e[0] === "#") c = String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  else c = ENT[e.toLowerCase()];
  return c == null ? null : c.replace(/[\x00-\x1f]/g, " ");
}
function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => entity(e) ?? m);
}
function unescapeJs(s, nl = "  ") {
  // JavaScript string escapes, replaced at the same length so offsets still match lines
  return s.replace(/\\(["'`\\nrt])/g, (m, c) => (c === "n" ? nl : c === "r" || c === "t" ? "  " : " " + c));
}
function* sentences(t) {
  let start = 0;
  for (let i = 0; i <= t.length; i++) {
    const c = t[i];
    let end = -1;
    if (i === t.length || c === "\n" || c === "\u2029") end = i;
    else if ((c === "." || c === "?" || c === "!") && (i + 1 === t.length || /[\s\u2029"'`)\]]/.test(t[i + 1]))) end = i + 1;
    if (end < 0) continue;
    const text = t.slice(start, end).replace(/[\s\u2029]+/g, " ").trim();
    if (text) yield { text, start: start + (t.slice(start, end).length - t.slice(start, end).trimStart().length) };
    start = end;
  }
}
function blank(s) { return s.replace(/[^\n]/g, " "); }
function squeeze(s) { return s.replace(/\s+/g, " ").replace(/>\s+</g, "><").trim(); }
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function lineIndex(t) { const a = [0]; for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) === 10) a.push(i + 1); return a; }
function lineAt(a, i) { let lo = 0, hi = a.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (a[mid] <= i) lo = mid; else hi = mid - 1; } return lo + 1; }
function excerpt(t, i) { return clip(t.slice(Math.max(0, i - 40), i + 50).replace(/<[^>]*>?/g, " ").replace(/\s+/g, " ").trim(), 90); }
function clip(s, n = 160) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }
function firstDiffIndex(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; }
function firstDiffLine(a, b) { return a.slice(0, firstDiffIndex(a, b)).split("\n").length; }

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { failures } = checkSite(process.argv[2] || "_site");
  process.exitCode = failures ? 1 : 0;
}
