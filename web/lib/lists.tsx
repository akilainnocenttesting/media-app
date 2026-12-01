import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Frame, Wide } from "@/components/frame";
import { JsonLd } from "@/components/json-ld";
import { Feed, Nothing, PageHead } from "@/components/parts";
import type { Card } from "./api";
import { site as readSite } from "./api";
import { words } from "./i18n";
import { at, type Locale } from "./locale";
import { metaOf } from "./meta";
import { breadcrumbs, collection, graph } from "./seo";
import { cards, viewOf } from "./view";

export type Query = Promise<{ cursor?: string | string[] }>;
export async function pagingOf(query: Query): Promise<{ cursor?: string }> {
  const { cursor } = await query;
  const one = Array.isArray(cursor) ? cursor[0] : cursor;
  if (one && !/^[A-Za-z0-9_=-]{1,200}$/.test(one)) notFound();
  return one ? { cursor: one } : {};
}
/**
 * The page's number, which the "older stories" link carries beside the cursor (S8): 1 without a cursor, 2 when a
 * cursor came without a readable number (an address from before the number was added).
 */
export async function pageNumber(query: Query): Promise<number> {
  const q = (await query) as { cursor?: string | string[]; page?: string | string[] };
  if (!q.cursor) return 1;
  const raw = Array.isArray(q.page) ? q.page[0] : q.page;
  const n = raw && /^[1-9]\d{0,4}$/.test(raw) ? Number(raw) : 2;
  return Math.max(2, n);
}
/** The address of page `page` of a list: the first page is the list's own address. */
export const pagePath = (path: string, cursor: string | undefined, page: number) =>
  page > 1 && cursor ? `${path}?cursor=${cursor}&page=${page}` : path;
/** "Ukurasa wa 2" or "Page 2" after a list's title, beyond the first page. */
export const pageTitle = (locale: Locale, title: string, page: number) =>
  page > 1 ? `${title}: ${words(locale)("pageN", { n: page })}` : title;
export type List = {
  locale: Locale;
  path: string;
  title: string;
  seoTitle?: string;
  text?: string;
  seoText?: string;
  found: { results: Card[]; next_cursor: string | null };
  /** 1 for the first page; see `pageNumber`. */
  page: number;
  /** The cursor this page was read with. */
  cursor?: string;
  others?: { locale: string; path: string }[];
  /** Home → … → this page, as the API gives it (S3). */
  trail?: { name: string; path: string }[];
  head?: ReactNode;
  data?: object[];
  lead?: boolean;
  hidden?: boolean;
  section?: string;
  rss?: string;
};
export const listMeta = async (l: List): Promise<Metadata> =>
  metaOf({
    site: await readSite(),
    locale: l.locale,
    // Each page is its own canonical (S8); older pages are for readers and for following links to the stories,
    // never for the index: `noindex, follow`.
    path: pagePath(l.path, l.cursor, l.page),
    title: pageTitle(l.locale, l.seoTitle || l.title, l.page),
    description: l.seoText || l.text,
    // The other language's older pages are read with another cursor: only the first page has a counterpart.
    others: l.page === 1 ? l.others : [],
    index: l.page === 1,
    rss: l.rss,
  });

/** A page of stories about one thing. */
export async function ListPage(l: List) {
  const site = await readSite();
  const view = viewOf(l.locale, site);
  const t = words(l.locale);
  return (
    <Frame
      locale={l.locale}
      path={l.path}
      place="home"
      view={view}
      title={l.title}
      section={l.section}
      other={l.others?.[0]?.path}
    >
      <JsonLd
        data={graph(
          // The API's trail where it gives one (S3): Home → … → this page.
          breadcrumbs(
            l.trail ?? [
              { name: t("navHome"), path: at(l.locale, "/") },
              { name: l.title, path: l.path },
            ],
          ),
          collection(
            pagePath(l.path, l.cursor, l.page),
            pageTitle(l.locale, l.title, l.page),
            l.found.results,
            l.page,
          ),
          ...(l.data ?? []),
        )}
      />
      <Wide>
        {l.head ?? <PageHead title={l.title} text={l.text} hidden={l.hidden} />}
        <Feed
          list={cards(l.found.results)}
          env={view}
          t={t}
          // The skeleton cannot know how many stories come, so a first page always leads: it never moves on arrival.
          lead={(l.lead ?? true) && l.page === 1}
          next={l.found.next_cursor ? pagePath(l.path, l.found.next_cursor, l.page + 1) : undefined}
          empty={<Nothing t={t} home={at(l.locale, "/")} />}
        />
      </Wide>
    </Frame>
  );
}
