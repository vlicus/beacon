-- Only /api/jobs calls correct_search, as anon. It is security definer, so no other role keeps it. Idempotent,
-- like the other migrations.
revoke execute on function public.correct_search(text) from authenticated;
