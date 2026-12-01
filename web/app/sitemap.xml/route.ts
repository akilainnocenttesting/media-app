import { pages, sitemapIndex, sitemapNews } from "@/lib/api";
import { XML } from "@/lib/cdn";
import { LOCALES } from "@/lib/locale";
import { absolute } from "@/lib/seo";
import { index, newest } from "@/lib/xml";

export const dynamic = "force-dynamic";
/** Each child's lastmod is the newest change among its own addresses, never the time this was made (S4). */
export async function GET() {
  const [{ months }, news, ...still] = await Promise.all([
    sitemapIndex(),
    sitemapNews(),
    ...LOCALES.map((l) => pages(l)),
  ]);
  // Home and the latest list change whenever any story does: the newest change of all, not of the newest month.
  const stories = newest(months.map((m) => m.modified_at));
  return new Response(
    index([
      { loc: absolute("/sitemaps/news.xml"), modified: newest(news.results.map((e) => e.modified_at)) },
      {
        loc: absolute("/sitemaps/pages.xml"),
        modified: newest([stories, ...still.flatMap((p) => p.results.map((r) => r.modified_at))]),
      },
      ...months.flatMap((m) => [
        { loc: absolute(`/sitemaps/stories-${m.month}.xml`), modified: m.modified_at },
        { loc: absolute(`/sitemaps/images-${m.month}.xml`), modified: m.modified_at },
        ...(m.videos > 0
          ? [{ loc: absolute(`/sitemaps/videos-${m.month}.xml`), modified: m.modified_at }]
          : []),
      ]),
    ]),
    { headers: XML },
  );
}
