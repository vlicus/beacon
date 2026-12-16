-- Corrects misspelled search words, following the pg_trgm docs' "Text Search Integration" recipe: a list of
-- every word in the jobs, with a trigram index, and the most similar listed word for one that is not there.
-- /api/jobs asks for a correction only when a search finds nothing. Idempotent, like the other migrations.

create extension if not exists pg_trgm with schema extensions;

-- 'simple' keeps words whole: the corrections are shown to the reader, so they must be real words.
create materialized view if not exists public.search_words as
  select word, ndoc from ts_stat($$
    select to_tsvector('simple', title || ' ' || company || ' ' || description) from public.jobs
  $$);

create index if not exists search_words_word_trgm_idx on public.search_words using gin (word extensions.gin_trgm_ops);
-- refresh ... concurrently needs a unique index.
create unique index if not exists search_words_word_idx on public.search_words (word);

-- Read only through correct_search.
revoke all on public.search_words from anon, authenticated;

-- Each word of the query that no job contains becomes the most similar word that some job does: the docs'
-- `word % x order by similarity`, plus their suggested check of a similar length (without it, "frontned"
-- becomes "front"). Words that are not plain letters and digits (quotes, -, search syntax) and words under
-- three letters, too short for trigrams, stay as typed, as does a word with no similar one.
create or replace function public.correct_search(query text) returns text
language sql stable security definer set search_path = ''
as $$
  select string_agg(
    coalesce(
      case
        when lower(t.token) !~ '^[[:alnum:]]+$' or length(t.token) < 3 then t.token
        when exists (select 1 from public.search_words w where w.word = lower(t.token)) then t.token
        else (
          select w.word from public.search_words w
          where w.word operator(extensions.%) lower(t.token)
            and abs(length(w.word) - length(t.token)) <= 2
          order by extensions.similarity(w.word, lower(t.token)) desc, w.ndoc desc
          limit 1
        )
      end,
      t.token
    ),
    ' ' order by t.n
  )
  from regexp_split_to_table(btrim(query), '\s+') with ordinality as t(token, n);
$$;

-- The ingest calls it after each run, so the list follows the jobs.
create or replace function public.refresh_search_words() returns void
language sql security definer set search_path = ''
as $$
  refresh materialized view concurrently public.search_words;
$$;

-- Supabase's default privileges grant every new function to anon and authenticated by name, so revoking
-- from public alone would leave anyone able to run the two-second refresh.
revoke execute on function public.correct_search(text) from public;
revoke execute on function public.refresh_search_words() from public, anon, authenticated;
grant execute on function public.correct_search(text) to anon, authenticated;
grant execute on function public.refresh_search_words() to service_role;
