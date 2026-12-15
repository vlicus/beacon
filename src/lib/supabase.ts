import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

// The prefix check stops a secret key (which bypasses RLS) from ever reaching the web server.
const env = z
  .object({
    SUPABASE_URL: z.httpUrl(),
    SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
  })
  .parse(process.env);

/** Read-only through RLS. Only Route Handlers use it: the browser never talks to Supabase. */
export const db = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
