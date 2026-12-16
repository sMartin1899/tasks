-- A note can only be in a collection that has the same owner, so the link
-- covers both the collection and the user.
alter table public.collections
  add constraint collections_id_user_id_key unique (id, user_id);

-- Deleting a collection keeps its notes and leaves them without a collection.
alter table public.notes
  add constraint notes_collection_id_fkey
  foreign key (collection_id, user_id)
  references public.collections (id, user_id)
  on delete set null (collection_id);

create index notes_collection_id_idx on public.notes (collection_id);
