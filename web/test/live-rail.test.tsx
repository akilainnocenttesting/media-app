import { type CardData, LiveRail } from "@news/ui/news";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { Site } from "@/lib/api";
import { viewOf } from "@/lib/view";
import { article, site } from "./data";

const env = viewOf("sw", site as unknown as Site);
const live = { ...article, id: "live-1", is_live: true, rail_title: "Bunge laanza" } as unknown as CardData;

describe("U2: the live rail is live coverage only", () => {
  test("nothing live: no rail at all", () => {
    expect(renderToStaticMarkup(<LiveRail cards={[]} env={env} title="Mubashara sasa" />)).toBe("");
    expect(renderToStaticMarkup(<LiveRail env={env} title="Mubashara sasa" />)).toBe("");
  });
  test("each ring is live, and the desk's line names it", () => {
    const html = renderToStaticMarkup(<LiveRail cards={[live]} env={env} title="Mubashara sasa" />);
    expect(html.match(/<li[^>]*class="story /g)).toHaveLength(1);
    expect(html).toContain('data-live=""');
    expect(html).toContain("Mubashara sasa");
    expect(html).not.toContain("data-tabs-go"); // no arrows: a phone swipes, a desk has one line
  });
});
