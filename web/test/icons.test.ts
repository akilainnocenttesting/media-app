import { describe, expect, test } from "vitest";
import type { Site } from "@/lib/api";
import { APPLE, ICO, ico, links, NAMES, png, SIZES, version } from "@/lib/icons";
import { site } from "./data";

const s = site as unknown as Site;
const pngSize = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];
const isPng = (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

describe("S1: icons from the brand in the database", () => {
  test("every page names the .ico, the PNGs in multiples of 48 px and the iOS icon", () => {
    const tags = links(s);
    expect(tags.map((l) => l.sizes)).toEqual(["48x48", "48x48", "96x96", "144x144", "192x192", "180x180"]);
    for (const size of SIZES) expect(size % 48).toBe(0);
    expect(tags.at(-1)).toMatchObject({ rel: "apple-touch-icon", type: "image/png" });
    // Every versioned address is one the route answers.
    for (const l of tags.slice(1)) expect(NAMES[l.href.split("/").at(-1) ?? ""]).toBeGreaterThan(0);
  });

  test("the address changes with the name, the symbol or the colour, and only then", () => {
    const v = version(s);
    expect(version({ ...s })).toBe(v);
    expect(version({ ...s, identity: { ...s.identity, brand_name: "Habari" } })).not.toBe(v);
    expect(version({ ...s, theme: { ...s.theme, color: "#8b0000" } })).not.toBe(v);
  });

  test("with no symbol, the initial on the brand colour, at the size asked", async () => {
    const bare = { ...s, identity: { ...s.identity, symbol: null } } as Site;
    for (const size of [16, 48, APPLE, 512]) {
      const b = await png(bare, size);
      expect(isPng(b)).toBe(true);
      expect(pngSize(b)).toEqual([size, size]);
    }
  });

  test("the .ico holds 16, 32 and 48 px PNG images that a reader can find", async () => {
    const images = await Promise.all(ICO.map(async (size) => ({ size, data: await png(s, size) })));
    const file = ico(images);
    expect([file.readUInt16LE(0), file.readUInt16LE(2), file.readUInt16LE(4)]).toEqual([0, 1, 3]);
    ICO.forEach((size, i) => {
      const at = 6 + 16 * i;
      expect(file.readUInt8(at)).toBe(size);
      const [length, offset] = [file.readUInt32LE(at + 8), file.readUInt32LE(at + 12)];
      const image = file.subarray(offset, offset + length);
      expect(isPng(image)).toBe(true);
      expect(pngSize(image)).toEqual([size, size]);
    });
  });
});
