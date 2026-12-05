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

## 6. The personal pricing page: two copies

- `assets/js/quote-page.js`: in the browser, the builder's preview.
- `functions/pricing/_quote_page.js`: on the server, renders `/pricing/for/<id>`.

They are identical except for the import line (`./pricing-engine.js?v=…` in the browser copy, `./_engine.js` on the server).

Check: `git diff --no-index assets/js/quote-page.js functions/pricing/_quote_page.js` shows only that line.
