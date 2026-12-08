# Keeping the site's copies in step

Since 2026-12-05 the checked-in pages and modules are the source for 3hue.net. They were first produced by a generator that is
not in this repository and is no longer used, so nothing rebuilds them: edit the files directly.

Some content exists in more than one file. When you change one copy, change the others in the same commit.

This note sits in `scripts/`, which `scripts/pages-build.mjs` leaves out of the published site.

## 1. The price engine: two identical copies

- `assets/js/pricing-engine.js`: in the browser, the pricing builder's live summary.
- `functions/pricing/_engine.js`: on the server, prices each stored quote.

Keep the two files byte for byte identical. `CATALOG` near the top holds every price.

Check: `git diff --no-index assets/js/pricing-engine.js functions/pricing/_engine.js` prints nothing.

## 2. The header and footer

The same `<head>` links, header (`<header class="site-top">`) and footer (`<footer class="site-footer">`) appear in:

- every page that loads `/assets/css/site.css`. List them with `git grep -l "/assets/css/site.css" -- "*.html"`.
- the six Client Vision pages that load `/assets/css/chrome.css`: `product/client-vision.html` and
  `services/{cmmc,eu-ai-act,hipaa,soc2,vciso}.html`.
- `functions/pricing/_shell.js` (`HEAD`, `NAV`, `FOOTER`), which wraps the pages the functions render.

## 3. Huey's knowledge base

`functions/api/_kb.js` restates the published pages, prices and contact details as plain text for the site assistant. Update it
whenever a page, a price or a contact detail it mentions changes; otherwise Huey answers with old facts.

## 4. Cache tokens

Shared files are loaded with a version token, for example `/assets/css/site.css?v=c097efdc`. The token is the first eight
characters of the file's SHA-1 (`sha1sum assets/css/site.css | cut -c1-8`; the repository stores LF line endings). When a change
must reach visitors who have the old file cached, compute the new token and replace the old one everywhere
(`git grep -l "site.css?v=c097efdc"`).

| File | Where its token appears |
| --- | --- |
| `site.css`, `site.js` | every page that loads them, and `functions/pricing/_shell.js` |
| `huey.js` | every page that loads it |
| `chrome.css`, `chrome.js` | the six Client Vision pages |
| `insights-article.css` | the insights articles |
| `portal.js` | the partner portal pages |
| `pricing-builder.js` | `pricing/build.html` |
| `pricing-engine.js`, `quote-page.js` | the `import` lines inside `assets/js/pricing-builder.js` and `assets/js/quote-page.js` |

A change to comments alone does not need a new token, because a cached old copy behaves the same. Some tokens therefore no longer
equal the hash of their file.

## 5. Prices written into page text

Prices from `CATALOG` are also written as text in pages, for example `pricing.html` and `pricing/rate-card.html`, and in
`functions/api/_kb.js`. A price change touches both engine copies (section 1), every page that shows the price (search for it,
for example `git grep -n '\$4,950'`) and the knowledge base (section 3).

Six pages also state their fixed public prices as structured data: a `<script type="application/ld+json">` block of `Service`
and `Offer` entries just before `</head>`, with the price as a plain number (`"price": 4950`). They are `pricing.html` (the
Client Vision plans, the AI Signals, Capacity+ and AI Signals Scale add-ons, and the Snapshot), `index.html`,
`services/snapshot.html`, `product/client-vision.html`, `services/ai-governance.html` and `services/iso-27001.html` (the
Snapshot). Find them with `git grep -l '"@type": "Offer"' -- "*.html"`. When a price, a plan or add-on name or the words that
describe it change on one of these pages, change its block in the same commit: each `price` is a `CATALOG` figure, and each
`name` and `description` is text that page shows. Managed by 3HUE has no fixed public price, so it has no block. Each
`provider` is only a reference, `{"@id": "https://3hue.net/#business"}`, to the firm entity other pages describe in full: a
type or name added there makes Google read a second business, one with no address.

## 6. The personal pricing page: two copies

- `assets/js/quote-page.js`: in the browser, the builder's preview.
- `functions/pricing/_quote_page.js`: on the server, renders `/pricing/for/<id>`.

They are identical except for the import line (`./pricing-engine.js?v=…` in the browser copy, `./_engine.js` on the server).

Check: `git diff --no-index assets/js/quote-page.js functions/pricing/_quote_page.js` shows only that line.

## 7. The consistency check on every build

`scripts/check-site.mjs` reads the built site and fails where it contradicts the site's own references:

- **Prices:** every dollar figure must be a figure in `CATALOG` (section 1). Only `pricing/rate-card.html` may also state prices
  that `CATALOG` does not hold. The few figures that are not prices are listed in the script (`NOT_PRICES`), each with its file
  and the reason; add to that list only figures that are not 3HUE prices.
- **The Snapshot credit:** a statement on a page, in the knowledge base or in function text fails if it gives the credit other
  terms than `CATALOG.snapshot.credit`: another period or start date, part of the fee, a credit against something other than
  Managed by 3HUE, or no credit against Managed.
- **Links:** an `href`, `src` or `action` that points to a `_redirects` source, or to a page `scripts/pages-build.mjs` leaves out,
  fails. A link to an `.html` form, to the other trailing-slash form or to a file that does not exist is listed as a warning.
- **Sitemap:** every entry must be on `https://3hue.net/` and served without a redirect.
- **Copies:** the rules of sections 1, 2, 4 and 6. The check takes the file names from those sections, so keep them current here.

If it cannot find or read one of its references, it fails.

`scripts/pages-build.mjs` runs it on `_site` after copying. A failure ends the build with an error, so Cloudflare Pages does not
deploy that push, and the live site stays on its last good deployment. Each finding is one line: the rule, the file and line,
what was found and what was expected, followed by a count of failures and warnings.

- Run it on a build: `npm run check:site` checks `_site`; `node scripts/check-site.mjs <folder>` checks another folder.
- Self-test: `npm run check:site:selftest` seeds each kind of contradiction, one at a time, into a copy of `_site`, and confirms
  that the check fails on each and passes on the unseeded copy.
