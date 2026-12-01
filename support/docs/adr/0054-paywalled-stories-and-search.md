# 0054. Stories for subscribers in search: the markup, and what Googlebot is served

Status: accepted, 2026-12-01 (final step, S7). Amends [ADR-0052](0052-subscriptions.md).

## Context

A story for subscribers is public only as its opening (ADR-0052): the same HTML for every reader, kept by the CDN.
Google's guidance for paywalled content asks two things of such a page:

1. Structured data that says the page is not free and which part is for subscribers: `isAccessibleForFree: false` on
   the article and a `hasPart` `WebPageElement` with `isAccessibleForFree: false` and a `cssSelector` naming that part
   by class. Without it, a page that shows search engines more than its readers may be treated as cloaking.
2. Nothing else. Serving Googlebot the whole text is allowed (then the same markup is what keeps it from being
   cloaking), but not required: a page that serves everyone its opening is simply indexed on its opening.

Serving Googlebot the whole text would mean a second, uncached version of each such page, chosen per request: the CDN
would have to send requests that claim to be Googlebot to the origin, and the origin would have to prove the claim
(the user agent proves nothing; reverse DNS to `googlebot.com` or `google.com` and a forward lookup back to the same
address, or Google's published address ranges), then render the whole story.

## Decision

**The markup, always.** A locked story's `NewsArticle` says `isAccessibleForFree: false` and
`hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".paywalled" }`. `.paywalled` is the
paywall section, which stands in the page for the part for subscribers; when a subscriber's island puts the whole
story in, it removes it. A free story says `isAccessibleForFree: true` and has no `hasPart`. The "Premium" mark is
read as its words; its crown is hidden from assistive technology.

**Googlebot gets what every reader gets: the opening.** No version for crawlers, for now:

- Every public page stays one cacheable document with nothing that depends on who asks. Nothing on the CDN or the
  origin branches on a user agent, so there is no path by which a forged one reaches paid text.
- No DNS lookups in the request path, no second rendering of each story, no cache keyed on the crawler.
- The cost: search indexes a locked story by its headline, standfirst, picture and opening paragraphs
  (`preview_paragraphs`, set in Settings → Subscriptions), not by its whole text.

**When to revisit.** After launch, with Search Console data: if locked stories rank clearly worse than free ones on the
same subjects, a later ADR adds the crawler version as described in the context above (verified by reverse and forward
DNS, cached per address for a day, never by user agent alone), with the same markup, so that it is not cloaking.

## Consequences

- `web/lib/seo.ts` `newsArticle` writes the markup from `article.locked`; `web/test/structured.test.ts` and the strict
  validator (`web/test/schema.ts`) check it; `seo.spec.ts` checks every page's structured data in a browser run.
- The editor's choice of how many paragraphs to show is also the choice of how much search sees.
- Google News Publisher Center and Search Console are where this is observed (STAGING, human actions D6).
