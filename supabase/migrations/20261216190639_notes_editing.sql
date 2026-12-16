-- New columns. collection_id gets its foreign key once collections exists.
alter table public.notes
  add column updated_at timestamptz not null default now(),
  add column collection_id uuid;

update public.notes set updated_at = created_at;

-- New notes belong to whoever creates them.
alter table public.notes alter column user_id set default auth.uid();

-- Keep updated_at current on every save.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger notes_set_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- Signed-in users can manage their own notes (reading was already allowed).
grant insert, update, delete on public.notes to authenticated;

create policy "Users can create their own notes"
  on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own notes"
  on public.notes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own notes"
  on public.notes for delete to authenticated
  using ((select auth.uid()) = user_id);
