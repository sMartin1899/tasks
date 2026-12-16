-- Each note belongs to one user; deleting the user deletes their notes.
alter table public.notes
  add column user_id uuid not null references auth.users (id) on delete cascade;

create index notes_user_id_idx on public.notes (user_id);

-- Read only: signed-in users can select, but not insert, update or delete.
grant select on public.notes to authenticated;

create policy "Users can read their own notes"
  on public.notes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
