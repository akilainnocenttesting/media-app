import type { Metadata } from "next";
import { VideoView } from "@/components/video";
import { byType, orMissing, site as readSite } from "@/lib/api";
import { words } from "@/lib/i18n";
import { pageNumber, pagePath, pageTitle, pagingOf, type Query } from "@/lib/lists";
import { at, type Locale } from "@/lib/locale";
import { metaOf } from "@/lib/meta";
import { cards } from "@/lib/view";

type Props = { params: Promise<{ locale: Locale }>; searchParams: Query };
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ locale }, paging, page] = await Promise.all([
    params,
    pagingOf(searchParams),
    pageNumber(searchParams),
  ]);
  const other: Locale = locale === "sw" ? "en" : "sw";
  return metaOf({
    site: await readSite(),
    locale,
    // Self-canonical; beyond the first page `noindex, follow` and no other language (S8).
    path: pagePath(at(locale, "/video"), paging.cursor, page),
    title: pageTitle(locale, words(locale)("videos"), page),
    others: page === 1 ? [{ locale: other, path: at(other, "/video") }] : [],
    index: page === 1,
  });
}
export default async function Page(props: Props) {
  const [{ locale }, paging, page] = await Promise.all([
    props.params,
    pagingOf(props.searchParams),
    pageNumber(props.searchParams),
  ]);
  const found = await orMissing(byType(locale, "video", paging));
  const path = at(locale, "/video");
  return (
    <VideoView
      locale={locale}
      list={cards(found.results)}
      found={found.results}
      here={pagePath(path, paging.cursor, page)}
      page={page}
      next={found.next_cursor ? pagePath(path, found.next_cursor, page + 1) : undefined}
    />
  );
}
