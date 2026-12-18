-- A collection can be shared with a read-only link. The link holds a long
-- random token, stored here. No token means the collection is not shared, and
-- removing the token turns the link off.
alter table public.collections
  add column share_token text,
  -- Unique so a link opens exactly one collection. Also serves as its index.
  add constraint collections_share_token_key unique (share_token),
  -- The app makes 43-character tokens. This stops a short, guessable one.
  add constraint collections_share_token_length
    check (share_token is null or length(share_token) >= 32);

-- Signed-out visitors still get no policy on any table: a policy would let
-- them list every shared collection. Instead, this function returns one shared
-- collection, and only to someone who already has its token. It returns the
-- collection's name and its notes' titles, text and dates, nothing else: no
-- user ids, no tags, no other tokens. It returns null for an unknown token.
--
-- It runs with its owner's rights (security definer) so that it can read past
-- row level security. The empty search_path stops anyone from swapping in
-- their own tables or functions with the same names.
create function public.get_shared_collection(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', c.name,
    'notes', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', n.id,
            'title', n.title,
            'body', n.body,
            'created_at', n.created_at,
            'updated_at', n.updated_at
          )
          order by n.updated_at desc
        )
        from public.notes n
        where n.collection_id = c.id
          and n.user_id = c.user_id
      ),
      '[]'::jsonb
    )
  )
  from public.collections c
  where c.share_token = token;
$$;

-- Only this function is opened to signed-out visitors, not the tables.
revoke execute on function public.get_shared_collection(text) from public;
grant execute on function public.get_shared_collection(text)
  to anon, authenticated;
