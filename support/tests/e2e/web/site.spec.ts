import { AxeBuilder } from "@axe-core/playwright";
import { api, DESK, expect, PHONE, places, ready, SMALL, test } from "./helpers";

test.describe("guest browsing", () => {
  test("from Home to a story, to its section, and back to the same place", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await ready(page, "/");
    let documents = 0;
    page.on("request", (r) => r.isNavigationRequest() && documents++);
    await page.evaluate(() => scrollTo(0, 400));
    const card = page.locator('[data-card="row"] a').nth(1);
    // biome-ignore lint/performance/useDomNodeTextContent: Playwright's Locator.innerText, the text a reader sees
    const headline = await card.innerText();
    await card.click();
    await expect(page.locator("article h1")).toHaveText(headline);
    await expect(page).toHaveTitle(new RegExp(headline.slice(0, 20)));
    await page.locator("article header a").first().click();
    await expect(page.locator("main h1")).toBeAttached();
    await page.goBack();
    await expect(page.locator("article h1")).toHaveText(headline);
    await page.goBack();
    await expect(page.locator('[data-card="lead"]').first()).toBeVisible();
    expect(Math.abs((await page.evaluate(() => scrollY)) - 400)).toBeLessThan(60);
    expect(documents).toBe(0); // never left the site
  });

  test("every page can be read without script", async ({ browser }) => {
    const all = await places("sw");
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    for (const [name, path] of Object.entries(all)) {
      if (!path) continue;
      const res = await page.goto(path);
      expect(res?.status(), name).toBe(name === "missing" ? 404 : 200);
      await expect(page.locator("h1").first(), name).toBeAttached();
      if (name !== "saved") expect(await page.locator("main .bone").count(), name).toBe(0);
    }
  });

  test("the other language, the same story", async ({ page }) => {
    const { article } = await places("sw");
    await page.setViewportSize(DESK);
    await page.goto(article ?? "");
    // In the story's own line (the header's language button moved to You → Language in e07bb41).
    await page.locator('article a[hreflang="en"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("article h1")).toBeVisible();
    await expect(page).toHaveURL(/\/en\//);
  });

  test("saved on this device, and forgotten again", async ({ page }) => {
    const { article } = await places("sw");
    await page.setViewportSize(PHONE);
    await ready(page, article ?? "");
    // biome-ignore lint/performance/useDomNodeTextContent: Playwright's Locator.innerText, the text a reader sees
    const headline = await page.locator("article h1").innerText();
    await page.locator('[data-bar] [data-do="save"]').click();
    await expect(page.locator('[data-bar] [data-do="save"]')).toHaveAttribute("aria-pressed", "true");
    await page.goto("/saved");
    await expect(page.locator("[data-saved] li")).toContainText(headline);
    await page.locator('[data-do="unsave"]').click();
    await expect(page.locator("[data-empty]")).toBeVisible();
  });

  test("a link is shared", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
    const { article } = await places("sw");
    await page.setViewportSize(PHONE);
    await ready(page, article ?? "");
    await page.locator('[data-bar] [data-do="share"]').click();
    await expect(page.locator("#toast")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://localhost:3000${article}`);
  });

  test("text size and scheme are kept, and nothing flashes", async ({ page }) => {
    await ready(page, "/profile");
    await page.locator('[data-schemes] input[value="dark"]').check({ force: true });
    await page.locator("[data-text-range]").fill("2");
    // Before anything is drawn on the next page, the choice is already on it.
    await page.addInitScript(() => {
      new MutationObserver((_, o) => {
        if (!document.body) return;
        (window as unknown as Record<string, unknown>).first = [
          document.documentElement.dataset.theme,
          document.documentElement.dataset.text,
          getComputedStyle(document.documentElement).getPropertyValue("--color-bg"),
        ];
        o.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto("/");
    const [theme, text, bg] =
      (await page.evaluate(() => (window as unknown as Record<string, string[]>).first)) ?? [];
    expect([theme, text]).toEqual(["dark", "2"]);
    expect(bg?.trim()).not.toBe("#ffffff");
    await page.emulateMedia({ colorScheme: "light" });
    const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(dark).not.toBe("rgb(255, 255, 255)");
  });

  test("shorts: one plays, the next when it is reached", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/shorts");
    const playing = () => page.evaluate(() => [...document.querySelectorAll("video")].map((v) => !v.paused));
    await expect.poll(async () => (await playing())[0], { timeout: 20_000 }).toBe(true);
    await page.locator("[data-shorts]").evaluate((el) => el.scrollTo(0, el.clientHeight));
    await expect
      .poll(async () => (await playing()).slice(0, 2).join(), { timeout: 20_000 })
      .toBe("false,true");
    await page.locator('[data-do="mute"]').nth(1).click();
    expect(await page.evaluate(() => document.querySelectorAll("video")[1]?.muted)).toBe(false);
  });

  test("a video plays when asked, and not before", async ({ page }) => {
    const { "video-story": path } = await places("sw");
    const asked: string[] = [];
    page.on("request", (r) => /\.m3u8|hls/.test(r.url()) && asked.push(r.url()));
    await ready(page, path ?? "");
    expect(asked).toEqual([]);
    await page.locator('[data-do="video"]').first().click();
    await expect
      .poll(() => page.evaluate(() => (document.querySelector("video")?.currentTime ?? 0) > 0), {
        timeout: 20_000,
      })
      .toBe(true);
  });

  test("offline: said, with the way to what was saved", async ({ page, context }) => {
    await ready(page, "/");
    await context.setOffline(true);
    await expect(page.locator("[data-offline]")).toBeVisible();
    await context.setOffline(false);
    await expect(page.locator("[data-offline]")).toBeHidden();
  });
});

test.describe("space is for news", () => {
  for (const path of ["/", "/en"])
    for (const size of [SMALL, PHONE])
      test(`the lead's whole headline and meta line stand above the bar: ${path} at ${size.width}`, async ({
        page,
      }) => {
        await page.setViewportSize(size);
        await page.goto(path);
        const rects = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)?.getBoundingClientRect();
          return {
            bar: box("[data-bar]")?.top ?? 0,
            headline: box('[data-card="lead"] h2')?.bottom ?? 1e9,
            meta: box('[data-card="lead"] p')?.bottom ?? 1e9,
            next: box('[data-card="row"]')?.top ?? 1e9,
            clamp: (() => {
              const h = document.querySelector('[data-card="lead"] h2');
              return h ? h.scrollHeight - h.clientHeight : 0;
            })(),
          };
        });
        expect(rects.headline).toBeLessThanOrEqual(rects.bar);
        expect(rects.meta).toBeLessThanOrEqual(rects.bar);
        expect(rects.clamp).toBeLessThanOrEqual(2);
        if (size === PHONE) expect(rects.next).toBeLessThan(rects.bar - 40);
      });

  test("an article's headline, standfirst and byline are in the first view; its picture is 40% at most", async ({
    page,
  }) => {
    const { article } = await places("sw");
    await page.setViewportSize(PHONE);
    await page.goto(article ?? "");
    const bar = await page.locator("[data-bar]").evaluate((e) => e.getBoundingClientRect().top);
    const header = await page.locator("article header").evaluate((e) => e.getBoundingClientRect().bottom);
    expect(header).toBeLessThanOrEqual(bar);
    const hero = await page
      .locator(".hero")
      .first()
      .evaluate((e) => e.getBoundingClientRect());
    expect(hero.height).toBeLessThanOrEqual(0.4 * PHONE.height + 1);
    expect(hero.height).toBeLessThanOrEqual((hero.width * 9) / 16 + 1);
  });

  test("the bar covers nothing: at the end of every story the last words are above it", async ({ page }) => {
    const all = await places("sw");
    await page.setViewportSize(PHONE);
    for (const path of [all.article, all.live, all["video-story"], all.page]) {
      if (!path) continue;
      await page.goto(path);
      const gap = await page.evaluate(() => {
        scrollTo(0, document.documentElement.scrollHeight);
        const bar = document.querySelector("[data-bar]")?.getBoundingClientRect().top ?? 0;
        const last =
          [...document.querySelectorAll("main p, main h3, footer a")].at(-1)?.getBoundingClientRect()
            .bottom ?? 0;
        return bar - last;
      });
      expect(gap, path).toBeGreaterThanOrEqual(0);
    }
  });

  test("the bar steps aside while reading down, and returns", async ({ page }) => {
    const { article } = await places("sw");
    await page.setViewportSize(SMALL);
    await ready(page, article ?? "");
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 120);
    await expect(page.locator("html")).toHaveAttribute("data-reading", "");
    await page.mouse.wheel(0, -120);
    await expect(page.locator("html")).not.toHaveAttribute("data-reading", "");
  });

  for (const locale of ["sw", "en"] as const)
    test(`meta is one line and nothing scrolls sideways, 320 to 1440: ${locale}`, async ({ page }) => {
      const all = await places(locale);
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        for (const [name, path] of Object.entries(all)) {
          if (!path) continue;
          await page.goto(path);
          const found = await page.evaluate(() => ({
            wide: document.documentElement.scrollWidth - innerWidth,
            // One line: the parts that do not fit are on a second line that is not shown.
            tall: [...document.querySelectorAll("[data-meta]")].filter(
              (p) => p.getBoundingClientRect().height > 30,
            ).length,
            // Nothing shown is cut: every visible part of a meta line is whole (R2).
            cut: [...document.querySelectorAll("[data-meta] > span")].filter((part) => {
              const line = part.parentElement?.getBoundingClientRect();
              const r = part.getBoundingClientRect();
              const shown = line && r.top < line.bottom - 1 && r.width > 0;
              return shown && line && (r.right > line.right + 1 || part.scrollWidth > part.clientWidth + 1);
            }).length,
            // If the time is not shown, the category wears its short name when it has one.
            // Only lines that are drawn: one inside a part not shown at this width has nothing to fit.
            unshort: [...document.querySelectorAll("[data-meta]")].filter((p) => {
              if (p.getBoundingClientRect().width === 0) return false;
              const time = p.querySelector("[data-time]")?.getBoundingClientRect();
              const hidden = time && time.top >= p.getBoundingClientRect().bottom - 1;
              const short = p.querySelector<HTMLElement>("[data-short]");
              return hidden && short?.hidden;
            }).length,
          }));
          // Which lines, by their words, for the failure message.
          const which = await page.evaluate(() =>
            [...document.querySelectorAll("[data-meta]")]
              .filter((p) => {
                if (p.getBoundingClientRect().width === 0) return false;
                const time = p.querySelector("[data-time]")?.getBoundingClientRect();
                const hidden = time && time.top >= p.getBoundingClientRect().bottom - 1;
                return hidden && p.querySelector<HTMLElement>("[data-short]")?.hidden;
              })
              .map((p) => `${p.textContent} (${Math.round(p.getBoundingClientRect().width)} px)`),
          );
          expect(found, `${name} at ${width}: ${which.join(" | ")}`).toEqual({
            wide: expect.any(Number),
            tall: 0,
            cut: 0,
            unshort: 0,
          });
          expect(found.wide, `${name} at ${width}`).toBeLessThanOrEqual(0);
        }
      }
    });

  test("a desk uses its width", async ({ page }) => {
    await page.setViewportSize(DESK);
    await page.goto("/");
    const right = await page
      .locator("main h2, main h3")
      .evaluateAll((l) => Math.max(...l.map((e) => e.getBoundingClientRect().right)));
    const left = await page
      .locator("main h2, main h3")
      .evaluateAll((l) => Math.min(...l.map((e) => e.getBoundingClientRect().left)));
    expect(right - left).toBeGreaterThan(1000);
    const { article } = await places("sw");
    await page.goto(article ?? "");
    expect(
      await page.locator('article[data-page="article"]').evaluate((e) => e.getBoundingClientRect().width),
    ).toBeLessThanOrEqual(704);
    await expect(page.locator("aside [data-card]").first()).toBeVisible();
  });

  test("no card shows a play button: the length in a corner says it is a video (R1)", async ({ page }) => {
    for (const path of ["/video", "/"]) {
      await page.goto(path);
      expect(await page.locator("[data-card] .rounded-full svg").count(), path).toBe(0);
      expect(await page.locator("[data-card] .size-16").count(), path).toBe(0);
    }
    await page.goto("/video");
    // One badge per width (the phone's in the top corner, the desk's at the foot): exactly one is shown.
    await expect(
      page
        .locator("[data-card]")
        .first()
        .getByText(/^\s*\d+:\d\d$/)
        .filter({ visible: true }),
    ).toHaveCount(1);
  });

  test("moving inside the site: no full reload, and a red bar only while a page is slow", async ({
    page,
  }) => {
    const { article, category } = await places("sw");
    await ready(page, "/");
    // A mark on this window: a full reload would wipe it.
    await page.evaluate(() => {
      (window as unknown as { kept: number }).kept = 1;
      new MutationObserver(() => {
        if (document.getElementById("progress")?.classList.contains("on"))
          document.documentElement.dataset.barSeen = "";
      }).observe(document.body, { subtree: true, attributes: true, childList: true });
    });
    // A slow page: the bar shows, in the brand's colour, and goes when the page is in.
    let release = () => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    await page.route(`http://localhost:3000${category}`, async (route) => {
      await held;
      await route.continue();
    });
    await page.locator(`a[href="${category}"]`).first().click();
    const bar = page.locator("#progress");
    await expect(bar).toHaveClass(/\bon\b/);
    const [colour, brand] = await bar.evaluate((b) => [
      getComputedStyle(b).backgroundColor,
      getComputedStyle(document.documentElement).getPropertyValue("--color-brand").trim(),
    ]);
    expect(colour).not.toBe("rgba(0, 0, 0, 0)");
    expect(brand).not.toBe("");
    release();
    await expect(page).toHaveURL(new RegExp(`${category}$`));
    await expect(bar).not.toHaveClass(/\bon\b/);
    await page.unroute(`http://localhost:3000${category}`);
    expect(await page.evaluate(() => (window as unknown as { kept?: number }).kept)).toBe(1);
    // Another page, and the window is still the same one.
    await page.evaluate((p) => {
      const a = document.createElement("a");
      a.href = p ?? "";
      a.textContent = "x";
      document.getElementById("main")?.append(a);
    }, article);
    await page.locator(`#main > a[href="${article}"]`).click();
    await expect(page.locator("article h1")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { kept?: number }).kept)).toBe(1);
    // Back is a page kept: at once, no bar.
    await page.evaluate(() => delete document.documentElement.dataset.barSeen);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${category}$`));
    expect(await page.evaluate(() => "barSeen" in document.documentElement.dataset)).toBe(false);
    expect(await page.evaluate(() => (window as unknown as { kept?: number }).kept)).toBe(1);
  });

  test("a row of sections that goes on says so, and its chevron goes on", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/");
    const row = page.locator("[data-tabs]");
    await expect(row).toHaveAttribute("data-after", "");
    await expect(row.getByRole("button", { name: "Sehemu za awali" })).toBeHidden();
    const more = row.getByRole("button", { name: "Sehemu zaidi" });
    await expect(more).toBeVisible();
    const box = await more.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    const scrolled = () => row.locator("ul").evaluate((u) => u.scrollLeft);
    const before = await scrolled();
    await more.click();
    await expect.poll(scrolled).toBeGreaterThan(before + 100);
    await expect(row.getByRole("button", { name: "Sehemu za awali" })).toBeVisible();
    // A desk that has room for every section shows no chevron, and every tab is reachable.
    await page.setViewportSize(DESK);
    await page.goto("/");
    const fits = await row.locator("ul").evaluate((u) => u.scrollWidth <= u.clientWidth + 1);
    if (fits) await expect(row.locator("[data-tabs-go]:visible")).toHaveCount(0);
    expect(
      await row
        .locator("li")
        .first()
        .evaluate((li) => li.getBoundingClientRect().left),
    ).toBeGreaterThanOrEqual(0);
  });

  test("U2: the live rail holds live coverage only; at a desk, one compact line", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await ready(page, "/");
    const rail = page.locator("section[data-stories]");
    if (!(await rail.count())) test.skip(true, "nothing live");
    const rings = rail.locator("li.story");
    expect(await rings.count()).toBeGreaterThan(0);
    for (const ring of await rings.all()) await expect(ring).toHaveAttribute("data-live", "");
    await page.setViewportSize(DESK);
    await expect(rings.first()).toBeHidden();
    expect((await rail.boundingBox())?.height ?? 99).toBeLessThanOrEqual(48);
    await expect(rail.getByText(/Mubashara sasa/i)).toBeVisible();
  });

  for (const locale of ["sw", "en"] as const)
    test(`the live rail: two lines under each ring, never cut inside a word (R3, U3): ${locale}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      // The seeded live coverage, as published: its own titles, the long Swahili words included.
      const live = (await api(`types/live_blog?locale=${locale}`)).results as { rail_title: string }[];
      expect(live.length, "the seed has live coverage").toBeGreaterThan(0);
      await page.goto(locale === "sw" ? "/" : "/en");
      const rail = page.locator("section:has(.rail-title)").first();
      await expect(rail).toBeVisible();
      expect((await rail.boundingBox())?.height ?? 0).toBeLessThanOrEqual(96);
      const shown = await rail.locator(".rail-title").evaluateAll((titles) =>
        titles.map((e) => {
          const words = [...e.querySelectorAll<HTMLElement>(".rail-word")];
          const box = e.getBoundingClientRect();
          return {
            text: words.map((w) => w.textContent).join(" "),
            lines: Math.round(box.height / parseFloat(getComputedStyle(e).lineHeight)),
            // A word on two lines is split; one wider than its box is clipped unless it ends in "…".
            split: words.filter((w) => w.getClientRects().length > 1).length,
            clipped: words.filter(
              (w) => w.scrollWidth > w.clientWidth + 1 && getComputedStyle(w).textOverflow !== "ellipsis",
            ).length,
            outside: words.filter((w) => {
              const r = w.getBoundingClientRect();
              return r.top < box.bottom - 1 && (r.left < box.left - 1 || r.right > box.right + 1);
            }).length,
          };
        }),
      );
      const titles = live.map((c) => c.rail_title);
      for (const s of shown) expect(titles, "a seeded live title").toContain(s.text);
      for (const s of shown)
        expect(s, s.text).toEqual({
          text: s.text,
          lines: expect.any(Number),
          split: 0,
          clipped: 0,
          outside: 0,
        });
      for (const s of shown) expect(s.lines, s.text).toBeLessThanOrEqual(2);
    });
});

test.describe("accessible", () => {
  for (const scheme of ["light", "dark"] as const)
    test(`axe finds nothing on any page: ${scheme}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      for (const size of [PHONE, DESK]) {
        await page.setViewportSize(size);
        for (const [name, path] of Object.entries(await places("sw"))) {
          if (!path) continue;
          await ready(page, path);
          const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            // Text over photographs is judged by eye, over a gradient (design/public-experience.md).
            .exclude(".cover")
            .exclude('[data-card="short"]')
            .exclude("[data-shorts]")
            .analyze();
          expect(
            violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`),
            `${name} ${size.width}`,
          ).toEqual([]);
        }
      }
    });

  test("the first stop is a link to the news, and one heading leads each page", async ({ page }) => {
    for (const [name, path] of Object.entries(await places("sw"))) {
      if (!path) continue;
      await page.goto(path);
      expect(await page.locator("h1").count(), name).toBe(1);
    }
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveAttribute("href", "#main");
  });

  test("targets a thumb can hit", async ({ page }) => {
    await page.setViewportSize(PHONE);
    for (const path of ["/", "/profile", "/search"]) {
      await page.goto(path);
      const small = await page
        .locator("header a, header button, [data-bar] a, [data-bar] button, main button")
        .evaluateAll((l) =>
          l
            .map((e) => [e.outerHTML.slice(0, 80), e.getBoundingClientRect()] as const)
            .filter(([, r]) => r.width > 0 && r.height > 0 && r.height < 44)
            .map(([h]) => h),
        );
      // The wordmark's link is inside a 56 px bar that is all of it.
      expect(small.filter((h) => !h.includes("text-headline"))).toEqual([]);
    }
  });
});

test.describe("YouTube", () => {
  test("nothing of it is asked for before it is pressed", async ({ page }) => {
    const found = (await api("types/youtube?locale=sw")).results?.[0] ?? null;
    test.skip(!found, "the seed has no YouTube story");
    const asked: string[] = [];
    page.on("request", (r) => /youtube|google/.test(r.url()) && asked.push(r.url()));
    await page.route(/youtube-nocookie/, (r) =>
      r.fulfill({ contentType: "text/html", body: "<p>player</p>" }),
    );
    await ready(page, found.path);
    expect(asked.filter((u) => !u.includes("i.ytimg.com"))).toEqual([]);
    await page.locator('[data-do="youtube"]').first().click();
    await expect(page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]')).toBeVisible();
  });
});

for (const locale of ["sw", "en"] as const)
  test(`U5: at 320 px the search hint fits and the button is inside the field (${locale})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const { search } = await places(locale);
    await ready(page, search ?? "/search");
    const field = page.locator("form[data-search] #q");
    const fits = await field.evaluate((el: HTMLInputElement) => {
      const style = getComputedStyle(el);
      const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return { text: el.placeholder, width: ctx.measureText(el.placeholder).width, room };
    });
    expect(fits.text.length, "a short hint").toBeLessThanOrEqual(20);
    expect(fits.width, `"${fits.text}" fits`).toBeLessThanOrEqual(fits.room);
    const box = await page.locator("form[data-search] > div").first().boundingBox();
    const go = page.locator("form[data-search] button[type=submit]");
    await expect(go).toHaveAccessibleName(/.+/);
    const b = await go.boundingBox();
    expect(box && b && b.x >= box.x && b.x + b.width <= box.x + box.width + 0.5, "inside the field").toBe(
      true,
    );
  });

test("U7: every section tile has its picture or the designed fallback, never a blank box", async ({
  page,
}) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { search } = await places("sw");
    await ready(page, search ?? "/search");
    const tiles = page.locator('main a.group.h-32[href^="/"]');
    expect(await tiles.count()).toBeGreaterThan(4);
    for (const tile of await tiles.all()) {
      const dressed = await tile.evaluate((a) => !!a.querySelector("img, [data-fallback] svg"));
      expect(dressed, `${await tile.getAttribute("href")} (${scheme})`).toBe(true);
    }
  }
});

for (const locale of ["sw", "en"] as const)
  test(`U7: no two Gundua tiles wear the same picture: ${locale}`, async ({ page }) => {
    const { search } = await places(locale);
    await ready(page, search ?? "/search");
    const pictures = await page
      .locator('main a.group.h-32[href^="/"][data-picture]')
      .evaluateAll((tiles) => tiles.map((a) => (a as HTMLElement).dataset.picture));
    expect(pictures.length, "tiles with pictures").toBeGreaterThan(3);
    expect(new Set(pictures).size, pictures.join(" ")).toBe(pictures.length);
  });

test("S10: a card coming into view is never faded: its grey text keeps AA at every frame", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await ready(page, "/");
  // A card whose top is just inside the bottom of the screen: the moment the entrance animation is half done.
  const faded = await page.evaluate(async () => {
    const card = [...document.querySelectorAll<HTMLElement>('main [data-card]:not([data-card="lead"])')].find(
      (c) => c.getBoundingClientRect().top > innerHeight,
    );
    if (!card) return "no card below the first screen";
    scrollBy(0, card.getBoundingClientRect().top - innerHeight + 40);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    let opacity = 1;
    for (let el: HTMLElement | null = card.querySelector("time"); el; el = el.parentElement)
      opacity *= Number(getComputedStyle(el).opacity);
    return opacity;
  });
  expect(faded).toBe(1);
});

test.describe("U4: rows of tabs", () => {
  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });
    test("no arrows: the row swipes, and fades where it goes on", async ({ page }) => {
      await ready(page, "/");
      await expect(page.locator("[data-tabs-go]:visible")).toHaveCount(0);
      const fade = await page.locator("[data-tabs] > ul").evaluate((u) => getComputedStyle(u).maskImage);
      expect(fade).toContain("gradient");
    });
  });
  test("with a mouse, an arrow never covers a tab's words", async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 800 });
    await ready(page, "/");
    const arrow = page.locator('[data-tabs] [data-tabs-go="1"]');
    test.skip(!(await arrow.isVisible()), "every tab fits at this width");
    const covered = await page.evaluate(() => {
      const go = document.querySelector('[data-tabs] [data-tabs-go="1"]')?.getBoundingClientRect();
      const row = (document.querySelector("[data-tabs] > ul") as HTMLElement).getBoundingClientRect();
      return go ? row.right - go.left : 0;
    });
    expect(covered, "px of tabs under the arrow").toBeLessThanOrEqual(0.5);
  });
});
