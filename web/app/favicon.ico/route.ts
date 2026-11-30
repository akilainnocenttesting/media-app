import { site as readSite } from "@/lib/api";
import { BRIEF, ICO, ico, png } from "@/lib/icons";

export const dynamic = "force-dynamic";
/** 16, 32 and 48 px in one file, at the address every browser asks for by itself. */
export async function GET() {
  const site = await readSite();
  const images = await Promise.all(ICO.map(async (size) => ({ size, data: await png(site, size) })));
  return new Response(new Uint8Array(ico(images)), {
    headers: { "content-type": "image/x-icon", "cache-control": BRIEF },
  });
}
