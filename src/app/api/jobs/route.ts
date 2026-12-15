import { CACHE_CONTROL, queryJobs } from "@lib/jobs";
import { JobsQuerySchema, paramsToQuery } from "@lib/schemas";
import { db } from "@lib/supabase";

export async function GET(request: Request) {
  // Every field has a .catch() fallback, so a hand-edited URL still gets jobs instead of a 400.
  const query = JobsQuerySchema.parse(paramsToQuery(new URL(request.url).searchParams));
  try {
    return Response.json(await queryJobs(db, query), { headers: { "Cache-Control": CACHE_CONTROL } });
  } catch (error) {
    console.error("GET /api/jobs:", error);
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
