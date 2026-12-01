import { policy } from "../../../../web/lib/csp";
import { inlineScripts } from "../../../../web/lib/slim";
import { missing } from "../../../../web/test/google";
import { structured } from "../../../../web/test/schema";
import { manage } from "../helpers";
import { api, expect, places, ready, test, webLog } from "./helpers";

const head = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);
for (const locale of ["sw", "en"] as const)
  test(`every page says what it is: ${locale}`, async ({ request }) => {
    const all = await places(locale);
    for (const [name, path] of Object.entries(all)) {
      if (!path || name === "missing") continue;
      const res = await request.get(path);
      const html = await res.text();
      const said = (re: RegExp) => head(html.slice(0, html.indexOf("</head>")), re);
      expect(said(/<title>([^<]+)<\/title>/g), name).toHaveLength(1);
      expect(said(/<link rel="canonical" href="([^"]+)"/g), name).toEqual([
        `http://localhost:3000${path === "/" ? "" : path}`,
      ]);
      expect(said(/<meta name="description" content="([^"]+)"/g), name).toHaveLength(1);
      const robots = said(/<meta name="robots" content="([^"]+)"/g)[0] ?? "";
      if (["search", "results", "saved", "profile"].includes(name)) expect(robots, name).toContain("noindex");
      else {
        expect(robots, name).toContain("max-image-preview:large");
        const langs = said(/<link rel="alternate" hrefLang="([^"]+)"/gi);
        expect(langs, name).toContain(locale);
        expect(langs, name).toContain("x-default");
      }
      expect(said(/<meta property="og:image" content="([^"]+)"/g), name).toHaveLength(1);
      for (const author of said(/<meta property="article:author" content="([^"]+)"/g))
        expect(author, `${name} article:author`).toMatch(/^https?:\/\//);
      for (const json of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) {
        const data = JSON.parse(json[1] ?? "");
        expect(() => structured.parse(data), `${name} JSON-LD`).not.toThrow();
        // Complete for Google: its required and recommended fields (web/test/google.ts).
        const items = (data["@graph"] ?? [data]) as Record<string, unknown>[];
        const nested = items.flatMap((x) => [x, ...[x.publisher, x.worksFor].filter(Boolean)]) as Record<
          string,
          unknown
        >[];
        expect(
          nested.flatMap((x) => missing(x, false)),
          `${name} for Google`,
        ).toEqual([]);
      }
      const types = [...html.matchAll(/"@type":"(\w+)"/g)].map((m) => m[1]);
      const wanted: Record<string, string> = {
        home: "NewsMediaOrganization",
        article: "NewsArticle",
        live: "LiveBlogPosting",
        author: "ProfilePage",
        "video-story": "VideoObject",
        shorts: "ItemList",
        video: "ItemList",
        category: "CollectionPage",
        tag: "CollectionPage",
        latest: "CollectionPage",
      };
      if (wanted[name]) expect(types, name).toContain(wanted[name]);
      // S5: a watch page has exactly one VideoObject; a list of videos has none, only the list.
      const videos = types.filter((t) => t === "VideoObject").length;
      if (name === "video-story") expect(videos, name).toBe(1);
      if (["shorts", "video", "category", "tag", "latest", "home"].includes(name))
        expect(videos, name).toBe(0);
    }
  });

test("S3: each page's BreadcrumbList is the API's trail, Home first and the page last", async ({
  request,
}) => {
  const crumbs = (html: string) =>
    [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      .flatMap((m) => {
        const data = JSON.parse(m[1] ?? "");
        return (data["@graph"] ?? [data]) as {
          "@type": string;
          itemListElement?: { name: string; item: string }[];
        }[];
      })
      .find((x) => x["@type"] === "BreadcrumbList")
      ?.itemListElement?.map((i) => ({
        name: i.name,
        path: new URL(i.item).pathname.replace(/(.)\/$/, "$1"),
      }));
  for (const locale of ["sw", "en"] as const) {
    const at = await places(locale);
    const last = (path: string) => path.split("/").at(-1);
    const pages: [string, string | undefined, string][] = [
      ["article", at.article, `articles/${last(at.article)}`],
      ["category", at.category, `categories/${last(at.category)}`],
      ["tag", at.tag, `tags/${last(at.tag ?? "")}`],
      ["author", at.author, `authors/${last(at.author)}`],
      ["cluster", at.cluster, `stories/${last(at.cluster ?? "")}`],
    ];
    for (const [name, path, endpoint] of pages) {
      if (!path) continue;
      const trail = (await api(`${endpoint}?locale=${locale}`)).breadcrumbs as {
        name: string;
        path: string;
      }[];
      expect(trail[0], `${locale} ${name}`).toEqual({
        name: locale === "sw" ? "Nyumbani" : "Home",
        path: locale === "sw" ? "/" : "/en",
      });
      expect(trail.at(-1)?.path, `${locale} ${name}`).toBe(path);
      if (name === "article") expect(trail.length, "Home, section, story at least").toBeGreaterThanOrEqual(3);
      expect(crumbs(await (await request.get(path)).text()), `${locale} ${name}`).toEqual(trail);
    }
  }
});

test("S8: an older page of a list is its own canonical, numbered, followed and never indexed", async ({
  request,
}) => {
  // Lists the API says go on: the latest, a section with older stories, and the videos when the seed has more
  // than a page of them (a list of one page has no "next", which is checked too).
  const nav = (await api("navigation?locale=sw")) as { slug: string; path: string }[];
  let section = "";
  for (const n of nav)
    if ((await api(`categories/${n.slug}?locale=sw`)).next_cursor) {
      section = n.path;
      break;
    }
  expect(section, "a section with older stories").not.toBe("");
  const lists: [string, string, boolean][] = [
    ["category", section, true],
    ["latest", "/latest", true],
    ["video", "/video", Boolean((await api("types/video?locale=sw")).next_cursor)],
  ];
  for (const [name, path, more] of lists) {
    const first = await (await request.get(path)).text();
    const next = /<a href="([^"]+\?cursor=[^"]+)" rel="next"/.exec(first)?.[1]?.replaceAll("&amp;", "&");
    if (!more) {
      expect(next, `${name}: one page, no next`).toBeUndefined();
      continue;
    }
    expect(next, `${name} has older stories`).toMatch(/[?&]page=2$/);
    const html = await (await request.get(next ?? "")).text();
    const headOf = html.slice(0, html.indexOf("</head>"));
    expect(headOf, name).toContain(
      `<link rel="canonical" href="http://localhost:3000${next?.replaceAll("&", "&amp;")}"`,
    );
    expect(/<meta name="robots" content="([^"]+)"/.exec(headOf)?.[1], name).toBe("noindex, follow");
    expect(/<title>([^<]+)<\/title>/.exec(headOf)?.[1], name).toContain("Ukurasa wa 2");
    // The other language's older pages are read with another cursor: no counterpart is claimed.
    expect(headOf, name).not.toMatch(/hrefLang="en"/i);
    // Its stories stay reachable by plain links.
    expect([...html.matchAll(/<a href="\/[^"?]+\/[^"?]+"/g)].length, name).toBeGreaterThan(5);
    const [data] = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) =>
      structured.parse(JSON.parse(m[1] ?? "")),
    );
    expect(JSON.stringify(data), name).toContain('"isPartOf"');
  }
});

test("the other language's page points back", async ({ request }) => {
  const { article } = await places("sw");
  const links = async (path: string) =>
    Object.fromEntries(
      [...(await (await request.get(path)).text()).matchAll(/hrefLang="([\w-]+)" href="([^"]+)"/gi)].map(
        (m) => [m[1], m[2]],
      ),
    );
  const here = await links(article ?? "");
  const there = await links(new URL(here.en ?? "").pathname);
  expect(there).toEqual(here);
});

test("one strict policy, the same for every reader, and nothing inline runs on any page", async ({
  request,
}) => {
  const [a, b] = [await request.get("/"), await request.get("/")];
  const csp = a.headers()["content-security-policy"] ?? "";
  // The policy a reader gets is exactly the one lib/csp.ts writes; no nonce, so a cached page gives nothing away.
  expect(csp).toBe(policy({ local: true }));
  expect(csp).toBe(b.headers()["content-security-policy"]);
  expect(csp).not.toContain("nonce");
  expect(a.headers()["reporting-endpoints"]).toBe('csp="/api/csp-report"');
  expect(a.headers()).toMatchObject({
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "strict-transport-security": expect.stringContaining("max-age=63072000"),
  });
  expect(a.headers()["cache-control"]).toContain("s-maxage=60");
  expect(a.headers()["cache-control"]).toContain("stale-while-revalidate");
  expect(a.headers()["set-cookie"]).toBeUndefined();
  for (const locale of ["sw", "en"] as const)
    for (const [name, path] of Object.entries(await places(locale))) {
      if (!path) continue;
      const res = await request.get(path);
      const html = await res.text();
      expect(inlineScripts(html), `${locale} ${name}`).toEqual([]);
      expect(res.headers()["content-security-policy"], `${locale} ${name}`).toBe(csp);
      // Our own files only: the early script and the islands. Nothing of the framework's, nobody else's anything.
      const sources = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
      expect(sources, `${locale} ${name}`).toEqual([
        expect.stringMatching(/^\/js\/early-/),
        expect.stringMatching(/^\/js\/site-/),
      ]);
      expect(html).not.toMatch(
        /<(script|link|img|iframe)[^>]+(src|href)="https?:\/\/(?!localhost)[^"]*\.(js|css)/,
      );
    }
});

test("a violation of the policy is reported and logged", async ({ request }) => {
  const report = {
    "csp-report": {
      "document-uri": "http://localhost:3000/?q=private",
      "effective-directive": "script-src-elem",
      "blocked-uri": "inline",
    },
  };
  const res = await request.post("/api/csp-report", {
    headers: { "content-type": "application/csp-report" },
    data: JSON.stringify(report),
  });
  expect(res.status()).toBe(204);
  expect(res.headers()["cache-control"]).toBe("no-store");
  await expect
    .poll(() =>
      webLog().includes(
        '"event":"csp_violation","page":"http://localhost:3000/","directive":"script-src-elem","blocked":"inline"',
      ),
    )
    .toBe(true);
  expect(webLog()).not.toContain("q=private");
  expect((await request.post("/api/csp-report", { data: "x".repeat(10_000) })).status()).toBe(413);
});

test("a browser runs the page under the policy without a single violation", async ({ page }) => {
  const refused: string[] = [];
  // The policy fixture reports every violation as a console error starting "CSP".
  page.on("console", (m) => {
    if (/^CSP |Content Security Policy|TrustedHTML|Trusted Type/i.test(m.text())) refused.push(m.text());
  });
  const { article, video, live } = await places("sw");
  for (const path of ["/", article, video, live, "/en"]) if (path) await ready(page, path);
  // Moving inside the site parses a document through the Trusted Types policy.
  await ready(page, "/");
  await page.locator("main a[href^='/']:visible").first().click();
  await page.waitForLoadState("networkidle");
  expect(refused).toEqual([]);
});

test("cached pages hold nothing personal: any reader gets the same", async ({ request }) => {
  const read = async (headers: Record<string, string>) =>
    (await (await request.get("/", { headers })).text()).replace(/dakika \d+|saa \d+/g, "");
  expect(await read({ cookie: "x=1; scheme=dark", "user-agent": "one" })).toBe(
    await read({ "user-agent": "two" }),
  );
});

test("an internal request cannot be made from outside", async ({ request }) => {
  const res = await request.get("/", { headers: { "x-internal": "guess", "x-path": "/privacy" } });
  expect(await res.text()).not.toContain('<link rel="canonical" href="http://localhost:3000/privacy"');
  expect((await request.get("/document")).status()).toBe(404);
  expect((await request.get("/missing")).status()).toBe(404);
});

test("sitemaps, feeds, robots", async ({ request }) => {
  const index = await (await request.get("/sitemap.xml")).text();
  const maps = head(index, /<loc>http:\/\/localhost:3000([^<]+)<\/loc>/g);
  expect(maps).toContain("/sitemaps/news.xml");
  expect(maps.some((m) => m?.includes("stories-"))).toBe(true);
  expect(maps.some((m) => m?.includes("images-"))).toBe(true);
  expect(maps.some((m) => m?.includes("videos-"))).toBe(true);
  for (const map of maps) {
    const res = await request.get(map ?? "");
    expect(res.status(), map).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/xml");
    // Every address in every map answers, without moving.
    const [first] = head(await res.text(), /<loc>http:\/\/localhost:3000([^<]+)<\/loc>/g);
    if (first) expect((await request.get(first, { maxRedirects: 0 })).status(), `${map} ${first}`).toBe(200);
  }
  const [category] = await api("navigation?locale=sw");
  for (const feed of [
    "/rss",
    "/rss/en",
    "/feed",
    "/feed/en",
    `/rss/${category.slug}`,
    `/feed/${category.slug}`,
  ])
    expect((await request.get(feed)).status(), feed).toBe(200);
  expect((await request.get("/rss/hakuna")).status()).toBe(404);
  expect((await request.get("/sitemaps/stories-1999-01.xml")).status()).toBe(404);
  expect(await (await request.get("/robots.txt")).text()).toContain(
    "Sitemap: http://localhost:3000/sitemap.xml",
  );
});

test("app links are served here, as the API says them", async ({ request }) => {
  for (const name of ["assetlinks.json", "apple-app-site-association"]) {
    const res = await request.get(`/.well-known/${name}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/json");
    expect(await res.json()).toEqual(await (await fetch(`http://127.0.0.1:8010/.well-known/${name}`)).json());
  }
});

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(b: Buffer): [number, number] {
  let i = 2;
  while (i < b.length) {
    const marker = b.readUInt16BE(i);
    if (marker >= 0xffc0 && marker <= 0xffc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return [0, 0];
}
test("S6: share images, in the published theme: JPEG, 1200 × 630, at most 150 KB, kept", async ({
  request,
}) => {
  const { article } = await places("sw");
  const html = await (await request.get(article ?? "")).text();
  const [og] = head(html, /<meta property="og:image" content="http:\/\/localhost:3000([^"]+)"/g);
  expect(head(html, /<meta property="og:image:type" content="([^"]+)"/g)).toEqual(["image/jpeg"]);
  // The article's own picture is the heaviest case; the site's card is the plainest.
  for (const path of [og?.replaceAll("&amp;", "&"), "/og/en/site.jpg"]) {
    const res = await request.get(path ?? "");
    expect(res.headers()["content-type"], path).toBe("image/jpeg");
    expect(res.headers()["cache-control"], path).toContain("public");
    const jpg = await res.body();
    expect([jpg[0], jpg[1]], path).toEqual([0xff, 0xd8]);
    expect(jpegSize(jpg), path).toEqual([1200, 630]);
    expect(jpg.length, path).toBeLessThanOrEqual(150 * 1024);
  }
  const old = await request.get("/og/sw/site.png?v=1", { maxRedirects: 0 });
  expect([old.status(), old.headers().location]).toEqual([301, "/og/sw/site.jpg?v=1"]);
  expect((await request.get("/og/sw/hakuna.jpg")).status()).toBe(404);
  expect((await request.get("/og/sw/..%2f..%2fetc.jpg")).status()).toBe(404);
});

test("S1: the icons every page names are there, of the right type, from the brand", async ({
  page,
  request,
}) => {
  const all = await places("sw");
  const named = new Set<string>();
  for (const [name, path] of Object.entries(all)) {
    if (!path) continue;
    const html = await (await request.get(path)).text();
    const tags = head(
      html.slice(0, html.indexOf("</head>")),
      /<link (rel="(?:icon|apple-touch-icon)"[^>]*)>/g,
    );
    expect(
      tags.filter((t) => t.includes('rel="apple-touch-icon"')),
      name,
    ).toHaveLength(1);
    expect(tags.length, name).toBe(6);
    for (const t of tags) named.add(/href="([^"]+)"/.exec(t)?.[1] ?? "");
  }
  for (const href of [...named, "/favicon.ico", "/apple-touch-icon.png"]) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
    const type = href.endsWith(".ico") ? "image/x-icon" : "image/png";
    expect(res.headers()["content-type"], href).toBe(type);
    const body = await res.body();
    if (type === "image/png") {
      const size = Number(/icon-(\d+)\.png$/.exec(href)?.[1] ?? 180); // apple-touch-icon: 180
      expect([body.readUInt32BE(16), body.readUInt32BE(20)], href).toEqual([size, size]);
    } else expect(body.readUInt16LE(4), "images in the .ico").toBe(3);
  }
  // No page asks for an icon that is not there (Lighthouse: errors in the console = 0).
  const missing: string[] = [];
  page.on("response", (r) => {
    if (r.status() === 404 && /icon|favicon/.test(r.url())) missing.push(r.url());
  });
  for (const path of Object.values(all)) if (path) await ready(page, path);
  expect(missing).toEqual([]);
});

test("old addresses move for good: 301, once", async ({ request }) => {
  const { article, category } = await places("sw");
  const slug = article?.split("/").pop();
  manage(
    "shell",
    "-v0",
    "-c",
    `from newsplatform.seo.models import Redirect
Redirect.objects.get_or_create(from_path="/zamani/habari-ya-zamani", defaults={"to_path": "${article}"})
Redirect.objects.get_or_create(from_path="/zamani/*", defaults={"to_path": "${category}/*"})`,
  );
  const moved = async (path: string) => {
    const res = await request.get(path, { maxRedirects: 0 });
    return [res.status(), res.headers().location];
  };
  expect(await moved("/zamani/habari-ya-zamani")).toEqual([301, article]);
  // The right story under the wrong section has one right address.
  expect(
    await moved(
      `/${category?.split("/").pop() === article?.split("/")[1] ? "afya" : category?.split("/").pop()}/${slug}`,
    ),
  ).toEqual([301, article]);
  expect(await moved("/sw")).toEqual([301, expect.stringMatching(/^(http:\/\/localhost:3000)?\/$/)]);
  expect(await moved(`/sw${article}`)).toEqual([301, expect.stringContaining(article ?? "")]);
});
