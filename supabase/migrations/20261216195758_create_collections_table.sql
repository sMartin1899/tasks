-- Each collection belongs to one user; deleting the user deletes their collections.
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade
);

alter table public.collections enable row level security;

create index collections_user_id_idx on public.collections (user_id);

-- Reuses the function created for notes.
create trigger collections_set_updated_at
  before update on public.collections
  for each row execute function public.set_updated_at();

-- Signed-in users can manage their own collections. Signed-out visitors get no access.
grant select, insert, update, delete on public.collections to authenticated;

create policy "Users can read their own collections"
  on public.collections for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own collections"
  on public.collections for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own collections"
  on public.collections for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own collections"
  on public.collections for delete to authenticated
  using ((select auth.uid()) = user_id);
