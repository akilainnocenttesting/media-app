# Progress

Source of truth for what to build: [SPEC.md](SPEC.md). Two-tier acceptance: **LOCAL** (proven in CI or against stand-ins) closes a milestone; **STAGING** (real cloud and vendors) is tracked and never claimed unobserved. What needs a person: [human-actions.md](runbooks/human-actions.md).

**Repository:** [akilainnocenttesting/media-app](https://github.com/akilainnocenttesting/media-app) is the one
canonical repository (the owner's decision, 2026-12-01). imanichizenga/media-app and gitlab.com/AkilaInnocent/media-app
are copies to archive or mirror (human-actions R4). Pushing from a Codespace: README, "Repository".

**Stop-the-line:** `final/p0-green` is [pull request 4](https://github.com/akilainnocenttesting/media-app/pull/4). Nothing
else merges until its CI is green, Soak passes 10 of 10 on Android and on iOS, it is merged, and `main` is green three
runs in a row. The run links are recorded in **Final step** below.

## Final step: every item, with evidence

Status is **done** only with evidence that was observed; **open** otherwise. "Audit" is the independent audit of
60a92da at the 300-post seed (2026-12-01).

| Item | What | Status | Evidence |
|---|---|---|---|
| §0 | One canonical repository, PR open, owner's setup written | done | Pull request 4; human-actions R1 to R7; README "Repository" |
| §1 | PR CI green → Soak 10/10 Android + iOS → merge → 3 green runs on main | open | CI run 46603642512 (first run of PR 4) |
| S1 | Site icons from the brand in the database | done | 0768e1a, ADR-0053; audit |
| S2 | Publisher: logo, `sameAs` | open (`sameAs`) | Logo: c46355c, audit. `sameAs` not yet |
| S3 | Breadcrumbs (API and JSON-LD) on articles, authors, tags | done | API: `test_breadcrumbs_lead_from_home_to_the_page_in_each_language`, older copies `test_an_article_published_before_s3_gets_the_whole_trail`; JSON-LD = API trail: `seo.spec.ts` S3 (sw, en), local 2026-12-01 |
| S4 | Sitemap `lastmod` per sitemap | done | 8c1ae80; audit |
| S5 | Video lists as `ItemList` | done | 60a92da; audit |
| S6 | JPEG share images under 150 KB | done | 60a92da; audit |
| S7 | Paywall markup (`isAccessibleForFree`, `hasPart.cssSelector`), no paid text in HTML | open (demo + E2E) | Unit level: 60a92da, ADR-0054, audit. Seeded premium stories and E2E not yet |
| S8 | Numbered older pages | done | 60a92da; audit |
| S8b | A bad cursor or any API 4xx gives 404 + noindex (or 301), never 5xx | done | Every API 4xx but 429 is a 404 page; search refuses a cursor it never gave. `states.spec.ts` on latest, section, tag, author, story, video, search, both languages, local 2026-12-01 |
| S9 | Home budget: ~60 stories, one icon sprite, no repeats in any row, cold Lighthouse ≥ 95 at 300 posts | open (sprite, cold-run measurement) | Home: top 4 per section, about 70 stories at 12 sections (166 before); Fupi deduplicated (U6). Fallback fonts were never used (behind generic families): fixed, article CLS 0.196 → 0.014. Local Lighthouse at 300 posts, 2026-12-01: every page 99–100, LCP 1741–1934 ms. Still open: one SVG sprite, perf.spec on a cold first load |
| S10 | No faded text | done | 688fc04; audit |
| S11 | Views and readers only from an admin-set floor | done | e3ac24d; audit |
| U1 | Breaking news on Home and section fronts only, one 48 px line | done | b517b40; audit |
| U2 | Live rail is live coverage only | done | b517b40, 688fc04; audit |
| U3 | Rail labels never clip mid-word (two lines, word ellipsis; editor warning > 12 characters) | done (web), app already shrank to fit | Per-word boxes; `site.spec.ts` with the seeded live titles at 360 px, sw and en; `admin/test/seo.test.ts`, local 2026-12-01 |
| U4 | Row arrows only for a hovering pointer, never over a tab | done | acb414a, 60a92da; audit |
| U5 | Search hint fits at 320 px | done | 36d77b4; audit |
| U6 | A story appears once on Home, in every row (Video and Fupi included) | done | d53555e; Fupi now counted as seen (`public_api.py` HomeView) |
| U7 | No picture twice in Gundua or any row; distinct live titles in the seed | done | Gundua: newest unused picture, web and app; `site.spec.ts` U7 (sw, en); seed: `test_seed_demo.py` distinct rail titles, local 2026-12-01 |
| U8 | Review galleries with real seed pictures (app on emulator + simulator, web with images) | open | |
| U9 | M4 + subscriptions gallery in `support/docs/design/screens/final` | open | |
| U10 | Video duration in one place on every card, web and app | open (app check) | Web: 60a92da |
| §4.1 | Web challenge + app attestation before any SMS; auto-pause + alert at budget; abuse load test | open | |
| §4.2 | Google and Apple sign-in in the app; link by provider ID; Apple token revocation | open | |
| §4.3 | k6: 5k likes/s on one post, exact counts | open | |
| §4.4 | Snippe: signed idempotent webhooks with replay protection, reconciliation, refunds, expiry, receipts, audit, no cache | open | |
| §4.5 | Push: FCM Test, preferences, quiet hours, daily cap, invalid-token cleanup | open | |
| §5.1 | Threat model for accounts, payments, push | open | |
| §5.2 | ZAP baseline in CI against the local stack | open | |
| §5.3 | k6 suites with a capacity model | open | |
| §5.4 | Backup and restore drill | open | [backup-restore.md](runbooks/backup-restore.md) exists; drill not yet run |
| §5.5 | Runbooks: SMS budget, payment webhooks, OTP failure spikes, Snippe outage | open | |
| §5.6 | Store readiness: privacy labels, data safety, in-app deletion, reviewer account, screenshots | open | |
| §5.7 | System checks refuse fake providers, LOCAL_SMS, WEB_LOCAL outside dev | open | |

| Milestone | LOCAL | STAGING |
|---|---|---|
| **M0 Foundation**, **M0-CLOSE**, **M1 Content core** | Done, merged (pull requests 7, 8) | Blocked: no AWS environment (A1 to A3) |
| **M2-DESIGN**, **M2-THEMES** | Done, merged (pull request 9). Design approved with changes D1 to D7; themes approved (G2) 2026-11-24 | n/a |
| **M3 Mobile app**, **M3.1**, **M3.2** | Done, merged (pull request 11, then M3.2 on main). G2 approved with changes 2026-11-25. Measured on the **emulator, not a phone**: cold start to cached news 1242 ms median (901 to 1810 over 7 runs), feed build p90 1.8 ms, raster p90 19 ms (software GPU). **G3 on a real phone still open** | Needs C1, D1, G3 |
| **M2 Website** | Done, merged (ADR-0045 to 0047): 58 website E2E tests (`e2e-web`), strict CSP without a nonce, Lighthouse 100 at the **40-post** seed (LCP 1.52 to 1.70 s). **Not yet measured at the 300-post seed** (final step, S9). The M2 gallery waits for G2 | Needs A1 to A3, A8, D5, D6 |
| **Search** (ADR-0049) | On main: API, OpenSearch with a Postgres fallback, the website's page, the app's field. Still to do: Terraform for the domain, the million-story load test | Needs A1 |
| **M4 Identity & engagement** (ADR-0050) | **In progress, on main** (4bd35f1): Beem, Google and Apple providers with Test buttons; SMS codes with an allowed-country list, per-phone, per-IP, per-prefix and hourly-budget limits (fail closed); rotating tokens; likes, saves, comments, follows; views and readers; the website's sign-in sheet and account; the app's phone sign-in, likes, comments, account. Still to do: web challenge and app attestation before any SMS, Google and Apple in the app, Apple token revocation, the abuse load test, the 5k likes/s test | Needs B1 to B3, C2, C5, D3, D4, F3 |
| **Subscriptions** (ADR-0052) | **In progress, on main** (8e6a1ea): Snippe behind the provider interface, plans, paywall. Still to do: the final step's §4 list (signed idempotent webhooks with replay protection proven, reconciliation, refunds, receipts, no paid content from a cache) | Needs a Snippe account |
| **Push** | **In progress, on main** (e07bb41): web push and notices, PWA. Still to do: FCM Test button, preferences, quiet hours, caps, invalid-token cleanup | Needs D2, C3 |
| M5 to M11 | Not started (M11's subset is the final step's §5) | Not started |

## Next session starts here

1. **Main green first** (final step §1). Branch `final/p0-green` (pull request 4), ahead of main:
   - `except A, B:` parenthesized; ruff targets py313, so the formatter keeps the parentheses and reports the 3.14-only
     form as a syntax error. Repository Python runs through `support/scripts/py` (uv, `/.python-version`).
   - The Flutter version is read from the repository root and fails loudly if empty; golden diffs upload by file name.
   - Stale `router.g.dart` and `app_config.g.dart` regenerated; `mobile-android` seeds 10 pictures (R4 unchanged).
   - bandit B104 (this, not `verify-otel.sh`, was the `api` job's failing step in run 46140878261; verify-otel passed
     there and 3 of 3 times locally).
   - gitleaks: 8 findings, none real ([security log](security/log.md)).
   - Admin dashboard CLS: fixed-shape panels.
   - `fix/android-emulator` merged (ADR-0048, Soak, `mobile-devices`); the iOS hang root-caused and fixed (ADR-0048
     addendum).
   - Proven locally 2026-11-30: 455 app tests, all backend tests (88.36 %), verify-otel 3 of 3, lint, typecheck, web unit
     tests, gitleaks clean. **Not yet proven in CI**: pull request 4.
2. Then: Soak 10 of 10 on each device, three green runs on main, run links here. Then §2 SEO, §3 UI, §4 M4 safety, §5.
3. The toolchain lives in `/tmp/toolchain` (`support/scripts/mobile-toolchain.sh` makes it again). If `uv` cannot reach
   PyPI from a Codespace, IPv6 is the cause (curl -6 fails, curl -4 works): add PyPI's IPv4 addresses to /etc/hosts.
4. Website checks: build admin (both proxy targets), then `WEB_LOCAL=1 API_PROXY_TARGET=http://127.0.0.1:8010 pnpm --filter @news/web... build`, then `pnpm --filter @news/e2e web`. Admin and website E2E share the `news_e2e` database and Redis: run them one after the other, never beside the backend tests.
5. Contract migration `site_config/0003` (delete the old `identity` row): scheduled for the release **after** launch.
6. Open risks: **never run against real AWS** (MediaConvert, GuardDuty, CloudFront purge, IAM and bucket policies, the
   `/theme/*` rule are plan-tested only).
7. Waiting for a person: R2 to R7 (the repository), A1 to A3, A8, G1 (1556 strings), G2 (galleries), G3, G5, G6.

## Human decisions

Recorded as given on **2026-11-24**.

> **G6 Brand.** Brand name, logos and the brand colour are DATABASE-DRIVEN (admin), never hardcoded. The brand direction is WHITE, RED and BLACK, with RED as the dominant brand colour. Provide THREE design themes selectable in admin. Default: "Red Signature" with a deep red. The placeholder name stays "Mfano News" until the client sets the real one in admin.

> **G2 Design.** The layout, structure and components in PR 9 are APPROVED WITH CHANGES D1–D7. Colour direction CHANGES per §2 (the theme system). The three themes need a fresh G2 sign-off on their gallery, but that sign-off does NOT block M3: the app is built against the theme contract, so themes are data.

> **Open design questions.** Tabs: Nyumbani, Video, Gundua, Hifadhi, Wewe — approved. Comments: a sheet over the story on the app (Instagram-style); a right-hand drawer on desktop — approved. Shorts are always dark, in every theme — approved.

The full text of the task these come from is summarised in [design/public-experience.md](design/public-experience.md) (rules, D1 to D7) and ADR-0029 onward.

> **G2 themes, 2026-11-24:** "i also approve your theme and design, now proceed with mobile, now in mobile i need more strong ui design". Same message: galleries may be zipped to free space, and `/tmp` may be used as long as no file is lost.

> **G2 app (PR 11), 2026-11-25:** "APPROVED WITH CHANGES S1–S5, N1–N7, V1–V4 below. Merge PR 11 only after M3.1 passes. Write ADR-0044 "Space and native conventions", superseding the parts of ADR-0043 it changes: display size on Home, feeds and categories sharing one row." Two principles: "SPACE IS FOR NEWS: chrome must never crowd out content." "NATIVE FIRST: each platform must feel like it belongs on that platform, while the brand, typography and card anatomy stay identical." The changes are listed in [ADR-0044](adr/0044-space-and-native.md).

## Acceptance

| Criterion | LOCAL | STAGING |
|---|---|---|
| M0 Deploys to staging from CI | Workflow linted, Terraform plan-tested | Blocked (A1 to A3). The Deploy job is **skipped**, and a warning now says so |
| M0 Admin signs in with mandatory passkey/TOTP | Met: E2E with a virtual authenticator | Not tried with a physical authenticator (G4) |
| M0 Audit hash chain verifiable | Met | WORM anchor only against an emulator |
| M0 S3 Test passes against real AWS | Steps and failures proven against an emulator, where it deliberately fails | Blocked (A8) |
| M0-CLOSE Dependency policy, PR triage | Met: ADR-0019; pull requests 1 to 5 closed, 6 merged | n/a |
| M0-CLOSE Staff sockets | Met: `test_realtime.py`, E2E in Chromium | WebSockets through CloudFront VPC origins unobserved |
| M0-CLOSE Queue autoscaling | Met: `test_ops.py`, plan tests | No scaling event observed |
| M0-CLOSE OpenTelemetry | Met: `support/scripts/verify-otel.sh`, in CI | No production collector chosen |
| M0-CLOSE Admin browser errors | Met: E2E against a local sink | No Sentry project (A9) |
| M0-CLOSE Compose profiles | Met: every service started healthy; storage contract 7 of 7 | n/a |
| M0-CLOSE Screenshot gallery | Met: `support/docs/design/screens/m0.zip` | n/a |
| M1 1 GB upload resumes after a cut and plays as adaptive HLS | Met: `python -m tests.live_upload` on 2026-11-24. 69 of 138 parts kept, each part sent once, four renditions decode to the last frame | Needs A8, A10 |
| M1 EXIF removed | Met: `test_media.py` | n/a |
| M1 Every YouTube address form normalises | Met: `test_youtube.py` | n/a |
| M1 Workflow permission matrix | Met: `test_content.py` | n/a |
| M1 Block fixtures validate on the API | Met: `test_blocks.py`; also TypeScript, Dart, editor round trip, web renderer | n/a |
| M1 Public read: query counts and cache headers | Met: `test_public_api.py` | CDN hit rate and purge delay unobserved |
| M1 Transcoding provider | FFmpeg end to end; MediaConvert against stubs | Needs A10: **AWS MediaConvert** → Test |
| M1 Malware scan | ClamAV protocol and GuardDuty verdicts against stubs; bucket policy plan-tested | Needs A10 |
| M1 Purge and revalidation sender | Met: `test_delivery.py`; receiver in M2 | Real purge unobserved |
| M1 Seed data | Met: `test_seed_demo.py`, 300 posts | n/a |
| M1 Category-scoped roles | Met: `test_taxonomy.py`, E2E | n/a |
| M1 Screenshot gallery | Met: `support/docs/design/screens/m1.zip` | n/a |

| M2-THEMES Derivation parity in Python, TypeScript and Dart | Met: shared vectors, `test_theme.py`, `theme.test.mjs`, `theme_test.dart` | n/a |
| M2-THEMES Any valid colour passes AA in every theme | Met: property tests over random colours | n/a |
| M2-THEMES SVG logos cleaned | Met: `test_brand.py`, 14 malicious samples | n/a |
| M2-THEMES Publish, four eyes, rollback, hashed stylesheet, no flash | Met: `test_brand.py`, E2E | CDN behaviour of `/theme/*` unobserved |
| M2-THEMES Gallery, axe, no sideways scroll | Met: 320 prototype screens, 0 findings | n/a |

| M2 Every public page server-rendered with ISR; signed, single-use revalidation | Met: `web/test`, `publish.spec.ts` (publish in admin → page updates) | Real CloudFront purge unobserved |
| M2 Strict CSP without a nonce (a CDN-kept nonce is no secret): `script-src 'self'`, Trusted Types, reports logged; HSTS; no third-party scripts | Met: `web/test/safety.test.ts`, `document.test.ts`; `seo.spec.ts` checks every page for inline scripts and a real browser for violations | Violation reports from real readers |
| M2 Structured data, sitemaps (News, image, video), RSS, hreflang, redirects | Met: schema validator, Google's required and recommended fields (`web/test/google.ts`, read 2026-11-26) on every page, News sitemap against Google's XSD; `seo.spec.ts` | Rich Results Test, Search Console |
| M2 axe in both schemes, no sideways scroll at 320 px, skeleton matches the page (8 px, CLS < 0.05) | Met: `site.spec.ts`, `states.spec.ts` | n/a |
| M2 Space rule: lead headline above the bottom bar at 360×640 | Met: `site.spec.ts` | n/a |
| M2 Lighthouse (phone, throttled, median of 3) on Home, Article, Category, Video, Live: LCP < 2.0 s, CLS < 0.05, TBT < 150 ms, JS < 120 KB; performance ≥ 95, accessibility and SEO 100, best practices ≥ 95 | Met 2026-11-26: LCP Home 1517 ms, Article 1595, Category 1587, Video 1695, Live 1588; CLS ≤ 0.002; TBT ≤ 5 ms; 6.6 KB script; every score 100. Fonts subsetted (65 KB, was 106) and an 800 px picture: they were the 0.4 s that put Video at the line | Field data needs real readers |
| M2 Guards for the document layer: no framework runtime or flight data, islands < 6 KB, true 404/301/503, complete without script, inside navigation falls back | Met: `contract.spec.ts`, `document.test.ts`, `site.spec.ts`, `states.spec.ts`; Next pinned, Dependabot patches only, [upgrade-next.md](runbooks/upgrade-next.md) | n/a |
| M2 The same product as the app (ADR-0044, M3.2) | Met: one-line meta (R2), rail titles (R3), no play buttons (R1), a row of sections that says it goes on, "Open in app" banner; differences in [consistency.md](design/consistency.md) | n/a |
| M2 Terraform plan tests for `web.tf`; the image builds and passes Trivy | Met in CI (`infra`, `images`) | ECS deploy needs A1 to A3 |
| M2 Gallery | Met: `support/docs/design/screens/m2.zip` (214): every page, phone and desk, light and dark, sw and en; three themes on Home, Article, Shorts, Category; skeleton, empty, offline, 404, 503; the app beside the web | Waiting for G2 |

| M3 Every screen a guest needs, sw and en, light and dark, three themes | Met: 128 goldens and checks | n/a |
| M3 Every content fixture renders | Met, except `long-article` as a picture (its blocks are covered by the others) | n/a |
| M3 Offline, saved articles, forced update, kill switches, theme at next cold start | Met: `app_test.dart`; on an emulator and a simulator in CI | Needs a published app |
| M3 iOS | Built without a signature; integration tests on a simulator against **recorded** answers (macOS runners cannot run the API's services) | Needs C1 |
| M3 Cold start < 1.5 s, 60 fps | **Not measured on a phone.** Emulator, not a phone: 1242 ms median cold start to cached news; frame build p90 1.8 ms (feed), 0.4 ms (Shorts); raster p90 19 ms on a software GPU, reported only | G3 |
| M3 Certificate pinning | Met against a test certificate | Needs A1 and real pins |
| M3 App and universal links | Files served and tested; warm and cold opening tested | Needs real ids and a domain |

## Carried forward

| Item | Where |
|---|---|
| Notification visuals use the theme and logo | M6 |
| Old `identity` settings row deleted (contract) | Next release |
| Ads approvals | M10 |
| Swahili text needs a native editor | G1, `support/docs/i18n/review.md` |
| Details of a failed integration test stay in the vendor's English; hints are bilingual | Decided |
| Content renderer in Flutter over all fixtures | M3 |
| Notifications on workflow transitions (the signal exists) | M6 |
| Search (ADR-0049) on branch `search`: API, OpenSearch + Postgres fallback, website page done; app field on Explore done 2026-11-27 (headlines while typing, results with filters, recent searches on the phone; `search_test.dart` on Android and iOS); Terraform for the domain and the million-story load test still to do | `search` |

## Defects found in M1 and fixed

- **The console could never have uploaded in AWS**: its role had no S3 access, its image missed two workspace packages, and the bucket had no CORS rule.
- **A waiting scan downloaded the whole file every 20 seconds**, up to 8 GB a time.
- **A failed purge was never retried**, and a broken website kept the CDN stale too.
- The shared schema accepted links such as `/\evil.example`, which browsers read as another site.
- Retrying a failed MediaConvert job reused its token, so AWS would have returned the failed job.
- Moving a picture's focal point put it back into scanning and blocked publishing; the editor did not notice when a file became ready.
- The calendar asked for 100 posts in editing order and silently dropped the rest of a busy week.
- Skeletons in the content list and the article were invisible: a plain space has no height.
- Dialog backdrops had not drawn since M0; logos lost their transparency; scheduling used the laptop's clock; an error in the live-update dialog appeared behind it; the editor scrolled sideways on phones; Zod asked for `eval`.

## Defects found in M0-CLOSE and fixed

- **The API exported no HTTP spans**: instrumentation ran after Django read its middleware, and the ASGI instrumentation was not installed. Both fail silently.
- Query-string values were exported in spans.
- Tests published Celery messages to the development broker.
- Phone tables cut off columns; invitations showed role keys; the dashboard grid had a hole; header buttons shifted phone layouts by 60px.

## Verification, 2026-11-23

Baseline before any change: 206 API tests (90.88%), 18 E2E, 97 contrast checks, 7 admin unit tests, 4 Terraform plan tests, all green. CI runs on GitHub and passes on `main`.

After: 258 API tests (91.44%), 20 E2E, 97 contrast checks, 31 admin unit tests, 6 Terraform plan tests, 7 storage contract checks, all green.

M1, 2026-11-24: 726 API tests, 37 E2E, 218 web unit tests, 8 Terraform plan tests, all green.

Not run in this environment, only in CI: Dart client regeneration, Semgrep, OSV, Trivy.

### Known limits
- No load tests (M11). No ZAP scan (needs staging). E2E is Chromium only.
- `support/docs/design/screens/m0` covers every pair of device, theme and language, not all eight combinations.
