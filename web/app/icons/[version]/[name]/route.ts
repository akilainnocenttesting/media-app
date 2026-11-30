import { site as readSite } from "@/lib/api";
import { BRIEF, FOREVER, NAMES, png, version } from "@/lib/icons";

export const dynamic = "force-dynamic";
/** /icons/<version>/icon-48.png … icon-512.png and apple-touch-icon.png, drawn from the brand (lib/icons.tsx). */
export async function GET(_: Request, { params }: { params: Promise<{ version: string; name: string }> }) {
  const { version: asked, name } = await params;
  const size = NAMES[name];
  if (!size) return new Response("Not found", { status: 404 });
  const site = await readSite();
  // An old version is answered with today's icon, but only briefly: the address is no longer forever.
  const body = await png(site, size);
  return new Response(new Uint8Array(body), {
    headers: { "content-type": "image/png", "cache-control": asked === version(site) ? FOREVER : BRIEF },
  });
}
