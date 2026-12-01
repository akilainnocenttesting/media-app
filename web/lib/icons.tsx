import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Site } from "@/lib/api";
import { mediaUrl } from "@/lib/seo";

/** The site's icons, drawn from the brand in the database (ADR-0053): the uploaded symbol, or its initial on the
 * brand colour until one is uploaded. Multiples of 48 px for search results (Google's guidance), 180 px for iOS,
 * 16 to 48 in the .ico, and 512 px (not a multiple of 48) only for installing the site, so never linked as an icon. */
export const SIZES = [48, 96, 144, 192] as const;
export const INSTALL = 512;
export const APPLE = 180;
export const ICO = [16, 32, 48] as const;
export const NAMES: Record<string, number> = {
  ...Object.fromEntries([...SIZES, INSTALL].map((s) => [`icon-${s}.png`, s])),
  "apple-touch-icon.png": APPLE,
};

/** Changes whenever what the icons are drawn from changes, so their addresses can be cached for ever. */
export function version(site: Site): string {
  const { brand_name, symbol } = site.identity;
  const from = [brand_name, symbol?.png.large ?? symbol?.png["1x"] ?? "", site.theme.color];
  return createHash("sha256").update(JSON.stringify(from)).digest("hex").slice(0, 12);
}

export type IconLink = { rel: string; href: string; sizes?: string; type: string };
/** The same tags on every page. */
export function links(site: Site): IconLink[] {
  const v = version(site);
  return [
    { rel: "icon", href: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
    ...SIZES.map((s) => ({
      rel: "icon",
      href: `/icons/${v}/icon-${s}.png`,
      sizes: `${s}x${s}`,
      type: "image/png",
    })),
    {
      rel: "apple-touch-icon",
      href: `/icons/${v}/apple-touch-icon.png`,
      sizes: "180x180",
      type: "image/png",
    },
  ];
}

let serif: Promise<Buffer> | null = null;
const font = () => {
  serif ??= readFile(join(process.cwd(), "fonts", "newsreader-600.woff"));
  return serif;
};

/** The symbol's largest rendition from our own media, or null (then the initial is drawn). */
async function symbol(site: Site): Promise<string | null> {
  const path = site.identity.symbol?.png.large ?? site.identity.symbol?.png["1x"];
  if (!path) return null;
  const url = mediaUrl(site, path);
  const local = process.env.API_PROXY_TARGET;
  const from = !site.media_base_url && local ? `${local}${new URL(url).pathname}` : url;
  try {
    const res = await fetch(from, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok || res.headers.get("content-type") !== "image/png") return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    return bytes.length > 2_000_000 ? null : `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

/** One square PNG. iOS draws its own corners, and a symbol is shown whole on white. */
export async function png(site: Site, size: number): Promise<Buffer> {
  const [mark, face] = await Promise.all([symbol(site), font()]);
  const initial = (site.identity.brand_name.trim()[0] ?? "N").toUpperCase();
  const image = new ImageResponse(
    mark ? (
      <div style={{ width: size, height: size, display: "flex", background: "#ffffff" }}>
        <img src={mark} alt="" width={size} height={size} style={{ objectFit: "contain" }} />
      </div>
    ) : (
      <div
        style={{
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: site.theme.color,
          color: "#ffffff",
          fontFamily: "Newsreader",
          fontSize: Math.round(size * 0.68),
          lineHeight: 1,
        }}
      >
        {initial}
      </div>
    ),
    { width: size, height: size, fonts: [{ name: "Newsreader", data: face, weight: 600 }] },
  );
  return Buffer.from(await image.arrayBuffer());
}

/** A .ico of PNG images, largest last: every browser since Windows Vista reads PNG entries. */
export function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2); // 1: icon
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, at); // 0 means 256
    head.writeUInt8(size >= 256 ? 0 : size, at + 1);
    head.writeUInt8(0, at + 2); // no palette
    head.writeUInt8(0, at + 3);
    head.writeUInt16LE(1, at + 4); // colour planes
    head.writeUInt16LE(32, at + 6); // bits per pixel
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

/** Addresses that carry the version are cached for ever; the two browsers ask for by name, briefly, and a brand
 * publication purges them (site_config/brand.py). */
export const FOREVER = "public, max-age=31536000, immutable";
export const BRIEF = "public, max-age=3600, s-maxage=300, stale-while-revalidate=600";
