-- Each tag belongs to one user; deleting the user deletes their tags.
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade
);

alter table public.tags enable row level security;

-- A user can't have the same tag twice, ignoring upper and lower case.
-- This also serves as the index on user_id.
create unique index tags_user_id_name_key on public.tags (user_id, lower(name));

create trigger tags_set_updated_at
  before update on public.tags
  for each row execute function public.set_updated_at();

-- Signed-in users can manage their own tags. Signed-out visitors get no access.
grant select, insert, update, delete on public.tags to authenticated;

create policy "Users can read their own tags"
  on public.tags for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own tags"
  on public.tags for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own tags"
  on public.tags for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own tags"
  on public.tags for delete to authenticated
  using ((select auth.uid()) = user_id);
