# 0053. The site's icons come from the brand in the database

Status: accepted, 2026-11-30 (final step, S1).

## Context

Pages named an icon only when a symbol had been uploaded, and then only its 64 px PNG. With no symbol, every browser
asked for `/favicon.ico` and got a 404: an error in the console, so Lighthouse's best practices fell, and search
results showed a blank globe. Google asks for a favicon that is a multiple of 48 px square, at a stable address,
crawlable.

## Decision

- **Drawn by the website**, with `next/og` (the share images' renderer) and the site's own Newsreader font, so the
  letter never depends on fonts installed on a server. From the uploaded symbol (its largest PNG, shown whole on
  white) or, until one is uploaded, the brand name's initial in white on the brand colour (`web/lib/icons.tsx`).
- **Sizes.** `rel=icon` PNGs at 48, 96, 144 and 192 px (multiples of 48); `apple-touch-icon` at 180 px;
  `/favicon.ico` holding 16, 32 and 48 px PNG images (a hand-written ICO container, no new dependency). 512 px is
  served for installing the site but is not linked as an icon: it is not a multiple of 48.
- **Addresses.** Every page links `/icons/<version>/…`, where the version is a hash of the brand name, the symbol and
  the brand colour: cached for a year, immutable, never purged. `/favicon.ico` and `/apple-touch-icon.png`, which
  browsers and crawlers ask for by name, are cached briefly (5 minutes at the CDN) and **purged on every brand
  publication** (`site_config/brand.py`, `BY_NAME`), which also refreshes `/` and `/en`.
- An old version's address answers with today's icon, cached briefly, never 404.

## Consequences

- No page can ask for an icon that does not exist (`seo.spec.ts`, S1).
- The installable-site manifest still lists the backend's SVG monogram or the symbol's renditions (ADR-0051,
  whose file is missing from the repository); the two monograms are drawn alike (initial, white, brand colour).
