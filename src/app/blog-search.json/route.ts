import { getBlogSearchEntries } from "@/lib/blog";

// Written to out/blog-search.json by the static export; the command menu fetches it the first time it opens,
// instead of every page carrying the whole article index in its RSC payload.
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await getBlogSearchEntries());
}
