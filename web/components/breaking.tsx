import { Pause, Play, Zap } from "@news/ui/icons";
import { ago, type CardData, type NewsEnv } from "@news/ui/news";
import type { T } from "@/lib/i18n";

/**
 * Breaking news, on Home and the section fronts only (U1, ADR-0044), under the fixed top: ONE line of 48 px, the
 * label with a beating dot, the headline cut with an ellipsis, how long ago. When there are several, they take turns
 * (islands/site.ts) in one grid cell, so the bar never changes height while they turn. Turning stops under the pointer or the keyboard, has a
 * pause button (WCAG 2.2.2), and does not start for those who asked for less motion. Its colours are the theme's.
 */
export function Breaking({ list, env, t }: { list: CardData[]; env: NewsEnv; t: T }) {
  if (list.length === 0) return null;
  const many = list.length > 1;
  return (
    <section
      aria-label={t("breaking")}
      aria-roledescription={many ? "carousel" : undefined}
      data-breaking={many ? "" : undefined}
      className="breaking relative overflow-hidden bg-signal-breaking-bg text-signal-breaking-fg"
    >
      <div className="relative mx-auto flex h-12 max-w-7xl items-center gap-3 px-4 lg:gap-4">
        <p className="flex shrink-0 items-center gap-2 font-bold text-caption text-signal-breaking-label uppercase tracking-wider">
          <span aria-hidden className="beat relative grid size-2.5 place-items-center">
            <span className="size-2.5 rounded-full bg-current" />
          </span>
          <Zap size={14} fill="currentColor" className="max-sm:hidden" />
          <span className="max-sm:sr-only">{t("breaking")}</span>
        </p>
        <ul className="grid min-w-0 flex-1" aria-live={many ? "off" : undefined}>
          {list.map((card, i) => (
            <li
              key={card.id}
              data-slide={i}
              data-on={i === 0 ? "" : undefined}
              aria-hidden={i > 0 ? "true" : undefined}
              inert={i > 0 ? true : undefined}
              aria-roledescription={many ? "slide" : undefined}
              aria-label={many ? t("breakingOf", { at: i + 1, total: list.length }) : undefined}
              className="slide relative col-start-1 row-start-1 flex min-w-0 items-baseline gap-2"
            >
              <a
                href={card.path}
                className="min-w-0 truncate font-semibold text-label after:absolute after:inset-0 hover:underline lg:text-body-m"
              >
                {card.headline}
              </a>
              <span className="shrink-0 whitespace-nowrap text-caption max-sm:hidden">
                {ago(card.published_at, env)}
              </span>
            </li>
          ))}
        </ul>
        {many && (
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-caption tabular-nums max-sm:hidden" data-breaking-at aria-hidden>
              1/{list.length}
            </span>
            <button
              type="button"
              data-breaking-pause
              data-pause={t("breakingPause")}
              data-play={t("breakingPlay")}
              aria-label={t("breakingPause")}
              className="tap grid w-11 place-items-center rounded-full hover:bg-white/10"
            >
              <Pause size={16} className="when-playing" />
              <Play size={16} className="when-paused" />
            </button>
          </div>
        )}
      </div>
      {/* One sweep of light as it arrives (globals.css). */}
      <span aria-hidden className="breaking-shine pointer-events-none absolute inset-0" />
    </section>
  );
}
