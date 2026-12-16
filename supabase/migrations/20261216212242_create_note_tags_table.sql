-- Needed so that note_tags can check that a note and a tag have the same owner.
alter table public.notes
  add constraint notes_id_user_id_key unique (id, user_id);

alter table public.tags
  add constraint tags_id_user_id_key unique (id, user_id);

-- Each row puts one tag on one note. Deleting the note or the tag deletes the
-- link, but not the other side.
create table public.note_tags (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null,
  tag_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id uuid not null default auth.uid(),
  -- A note can't have the same tag twice. Also serves as the index on note_id.
  constraint note_tags_note_id_tag_id_key unique (note_id, tag_id),
  constraint note_tags_note_id_fkey
    foreign key (note_id, user_id)
    references public.notes (id, user_id) on delete cascade,
  constraint note_tags_tag_id_fkey
    foreign key (tag_id, user_id)
    references public.tags (id, user_id) on delete cascade
);

alter table public.note_tags enable row level security;

create index note_tags_tag_id_idx on public.note_tags (tag_id);
create index note_tags_user_id_idx on public.note_tags (user_id);

create trigger note_tags_set_updated_at
  before update on public.note_tags
  for each row execute function public.set_updated_at();

-- Signed-in users can manage their own links. Signed-out visitors get no access.
grant select, insert, update, delete on public.note_tags to authenticated;

create policy "Users can read their own note tags"
  on public.note_tags for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own note tags"
  on public.note_tags for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own note tags"
  on public.note_tags for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own note tags"
  on public.note_tags for delete to authenticated
  using ((select auth.uid()) = user_id);
