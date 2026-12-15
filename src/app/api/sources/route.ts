import { CACHE_CONTROL, queryLatestRuns } from "@lib/jobs";
import { db } from "@lib/supabase";

export async function GET() {
  try {
    return Response.json(await queryLatestRuns(db), { headers: { "Cache-Control": CACHE_CONTROL } });
  } catch (error) {
    console.error("GET /api/sources:", error);
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
