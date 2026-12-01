import { site as readSite } from "@/lib/api";
import { APPLE, BRIEF, png } from "@/lib/icons";

export const dynamic = "force-dynamic";
/** iOS asks for this address when a page names none (and some crawlers always do). */
export async function GET() {
  const body = await png(await readSite(), APPLE);
  return new Response(new Uint8Array(body), {
    headers: { "content-type": "image/png", "cache-control": BRIEF },
  });
}
