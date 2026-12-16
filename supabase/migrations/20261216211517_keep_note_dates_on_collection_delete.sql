-- Deleting a collection clears collection_id on its notes. That is not an edit
-- to the note, so it must not change updated_at.
--
-- pg_trigger_depth() is 0 for updates made directly (such as from the app), and
-- higher for updates the database makes itself, such as "on delete set null".
create or replace trigger notes_set_updated_at
  before update on public.notes
  for each row
  when (pg_trigger_depth() = 0)
  execute function public.set_updated_at();
