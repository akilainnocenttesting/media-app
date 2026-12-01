import { describe, expect, test } from "vitest";
import {
  breadcrumbs,
  collection,
  graph,
  json,
  newsArticle,
  organization,
  videoObject,
  website,
} from "@/lib/seo";
import { article, image, site, video } from "./data";
import { missing } from "./google";
import { structured } from "./schema";

const ok = (...items: object[]) => structured.parse(JSON.parse(json(graph(...items))));
const trail = breadcrumbs([
  { name: "Mfano", path: "/" },
  { name: "Siasa", path: "/siasa" },
]);

describe("structured data", () => {
  test("an article, its trail, its publisher", () => {
    const made = ok(newsArticle(site, article), trail, organization(site), website(site, "sw"));
    const [news] = made["@graph"] as { image: string[]; publisher: { logo: { url: string } } }[];
    expect(news?.image).toEqual(
      ["16x9", "4x3", "1x1"].map((r) => `https://media.example/${image.crops}crop-${r}.jpg`),
    );
    // The logo is the database's, never ours.
    expect(news?.publisher.logo.url).toBe("http://localhost:3000/theme/s3.png");
  });
  test("S7: a story for subscribers says which part is theirs; a free one is free", () => {
    const [locked] = ok(newsArticle(site, { ...article, premium: true, locked: true }))["@graph"];
    expect(locked).toMatchObject({
      isAccessibleForFree: false,
      hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".paywalled" },
    });
    const [free] = ok(newsArticle(site, article))["@graph"];
    expect(free).toMatchObject({ isAccessibleForFree: true });
    expect(free).not.toHaveProperty("hasPart");
  });
  test("a correction is said", () =>
    expect(JSON.stringify(newsArticle(site, { ...article, correction_note: "Tarehe" }))).toContain("Tarehe"));
  test("a live blog, while it runs and after", () => {
    const body = {
      version: 1,
      blocks: [
        {
          type: "live_update",
          id: "u1",
          time: "2026-11-25T06:30:00Z",
          title: "",
          blocks: article.body.blocks,
        },
      ],
    };
    const live = { ...article, type: "live_blog" as const, body } as typeof article;
    ok(newsArticle(site, live));
    const [ended] = ok(newsArticle(site, { ...live, live_ended_at: "2026-11-25T09:00:00Z" }))["@graph"];
    expect(ended).toMatchObject({ "@type": "LiveBlogPosting", coverageEndTime: "2026-11-25T09:00:00Z" });
  });
  test("a video of ours, and one of YouTube's", () => {
    ok(videoObject(site, { ...article, video, duration_ms: 95_000 } as never));
    const [tube] = ok(videoObject(site, { ...article, image: null, youtube_id: "dQw4w9WgXcQ" } as never))[
      "@graph"
    ];
    expect(tube).toMatchObject({ embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" });
  });
  test("a list page is a CollectionPage with an ItemList of addresses, never VideoObjects (S5, S8)", () => {
    const list = [{ path: "/siasa/a" }, { path: "/siasa/b" }, { path: "/michezo/c" }];
    const [first] = ok(collection("/siasa", "Siasa", list))["@graph"];
    expect(first).toMatchObject({
      "@type": "CollectionPage",
      url: "http://localhost:3000/siasa",
      mainEntity: {
        numberOfItems: 3,
        itemListElement: [{ position: 1, url: "http://localhost:3000/siasa/a" }, {}, {}],
      },
    });
    expect(first).not.toHaveProperty("isPartOf");
    const [later] = ok(collection("/siasa?cursor=abc&page=2", "Siasa: Ukurasa wa 2", list, 2))["@graph"];
    // Page 2 is its own page, part of the first.
    expect(later).toMatchObject({
      "@id": "http://localhost:3000/siasa?cursor=abc&page=2",
      isPartOf: { "@id": "http://localhost:3000/siasa" },
    });
    expect(JSON.stringify(later)).not.toContain("VideoObject");
  });
  test("a YouTube video's first thumbnail is its 1280 px frame", () => {
    const tube = videoObject(site, { ...article, image: null, youtube_id: "dQw4w9WgXcQ" } as never);
    expect(tube.thumbnailUrl[0]).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg");
  });
  test("the validator itself refuses what is wrong", () => {
    expect(() => ok({ ...newsArticle(site, article), datePublished: "yesterday" })).toThrow();
    expect(() => ok({ ...newsArticle(site, article), hedline: "x" })).toThrow();
    expect(() => ok({ ...newsArticle(site, article), author: [] })).toThrow();
  });
  test("nothing in it can close its element", () => {
    const text = json({ a: "</script><script>alert(1)</script>\u2028" });
    expect(text).not.toContain("<");
    expect(text).not.toContain("\u2028");
    expect(JSON.parse(text).a).toContain("</script>");
  });
});

describe("complete for Google (test/google.ts)", () => {
  const items = (...made: object[]) =>
    (JSON.parse(json(graph(...made)))["@graph"] as Record<string, unknown>[]).filter((x) => x["@type"]);
  test("an article, a live blog, a video, a trail and the publisher lack nothing Google asks for", () => {
    const live = { ...article, type: "live_blog" as const } as typeof article;
    for (const item of items(
      newsArticle(site, article),
      newsArticle(site, live),
      videoObject(site, { ...article, video, duration_ms: 95_000 } as never),
      videoObject(site, { ...article, youtube_id: "dQw4w9WgXcQ", duration_ms: 95_000 } as never),
      trail,
      organization(site),
    ))
      expect(missing(item), String(item["@type"])).toEqual([]);
  });
  test("the check itself finds what is missing", () => {
    expect(missing({ "@type": "VideoObject", name: "x" })).toEqual([
      "VideoObject: required thumbnailUrl",
      "VideoObject: required uploadDate",
      "VideoObject: recommended contentUrl|embedUrl",
      "VideoObject: recommended description",
      "VideoObject: recommended duration",
    ]);
    expect(missing({ "@type": "BreadcrumbList", itemListElement: [{ position: 1, name: "a" }] })).toContain(
      "BreadcrumbList: at least two items",
    );
  });
});

describe("S2: the publisher", () => {
  test("its logo is the database's symbol, its largest square rendition at its own size, at least 112 px", () => {
    const org = organization(site) as unknown as { logo: { url: string; width: number; height: number } };
    expect(org.logo).toEqual({
      "@type": "ImageObject",
      url: "http://localhost:3000/theme/s3.png",
      width: 192,
      height: 192,
    });
  });
  test("with no symbol yet, the brand's initial drawn at 512 px (ADR-0053), never no logo", () => {
    const bare = { ...site, identity: { ...site.identity, symbol: null } } as typeof site;
    const org = organization(bare) as unknown as { logo: { url: string; width: number } };
    expect(org.logo.url).toMatch(/^http:\/\/localhost:3000\/icons\/[0-9a-f]{12}\/icon-512\.png$/);
    expect(org.logo.width).toBeGreaterThanOrEqual(112);
  });
  test("its profiles elsewhere come from the admin, and its policies are named", () => {
    const org = organization(site) as unknown as Record<string, unknown>;
    expect(org.sameAs).toEqual(["https://x.com/mfano"]);
    expect(org.publishingPrinciples).toBe("http://localhost:3000/editorial-policy");
    expect(org.correctionsPolicy).toBe("http://localhost:3000/corrections");
  });
});
