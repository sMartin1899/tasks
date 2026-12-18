# Supabase schema

**Used by:** the `tasks-lab-supabase` notes app (GitHub: `sMartin1899/tasks`)
**Supabase project:** `tasks` (project ID `fkmgznlywwnnksxsmybe`)

The files in `supabase/migrations/` are the source of truth. This page describes
the `public` schema after all the migrations listed below have been applied.
Update it whenever you add a migration.

## Tables

### `notes`

| Column | Type | Required | Default | Description |
|---|---|---|---|---|
| `id` | `uuid` | Yes | `gen_random_uuid()` | Primary key |
| `title` | `text` | Yes | None | The note's title |
| `body` | `text` | No | None | The note's text |
| `created_at` | `timestamptz` | Yes | `now()` | When the note was created |
| `updated_at` | `timestamptz` | Yes | `now()` | Set automatically when the note is edited or moved |
| `user_id` | `uuid` | Yes | `auth.uid()` | The owner; references `auth.users.id` |
| `collection_id` | `uuid` | No | None | The note's collection; references `collections` |

Indexes: `user_id`, `collection_id`.

### `collections`

| Column | Type | Required | Default | Description |
|---|---|---|---|---|
| `id` | `uuid` | Yes | `gen_random_uuid()` | Primary key |
| `name` | `text` | Yes | None | The collection's name |
| `created_at` | `timestamptz` | Yes | `now()` | When the collection was created |
| `updated_at` | `timestamptz` | Yes | `now()` | Set automatically on every update |
| `user_id` | `uuid` | Yes | `auth.uid()` | The owner; references `auth.users.id` |
| `share_token` | `text` | No | None | Set while the collection is shared with a link; see Access |

Indexes: `user_id`; `share_token`, which is unique. The pair (`id`, `user_id`) is
unique, so that `notes` can reference it. A `share_token` must be at least 32
characters long; the app makes 43-character random ones.

### `tags`

| Column | Type | Required | Default | Description |
|---|---|---|---|---|
| `id` | `uuid` | Yes | `gen_random_uuid()` | Primary key |
| `name` | `text` | Yes | None | The tag's name |
| `created_at` | `timestamptz` | Yes | `now()` | When the tag was created |
| `updated_at` | `timestamptz` | Yes | `now()` | Set automatically on every update |
| `user_id` | `uuid` | Yes | `auth.uid()` | The owner; references `auth.users.id` |

Indexes: `user_id` with the lowercase `name`, which is unique. A user can't have
the same tag twice, ignoring upper and lower case.

### `note_tags`

Each row puts one tag on one note.

| Column | Type | Required | Default | Description |
|---|---|---|---|---|
| `id` | `uuid` | Yes | `gen_random_uuid()` | Primary key |
| `note_id` | `uuid` | Yes | None | The note; references `notes` |
| `tag_id` | `uuid` | Yes | None | The tag; references `tags` |
| `created_at` | `timestamptz` | Yes | `now()` | When the tag was put on the note |
| `updated_at` | `timestamptz` | Yes | `now()` | Set automatically on every update |
| `user_id` | `uuid` | Yes | `auth.uid()` | The owner of both the note and the tag |

Indexes: `note_id` with `tag_id`, which is unique, so a note can't have the same
tag twice; `tag_id`; `user_id`.

## Relationships

- A user can have many notes, collections and tags. Each of them belongs to
  exactly one user.
- A note can have many tags, and a tag can be on many notes. `note_tags` holds
  these links.
- A note can only have tags with the same owner. The foreign keys enforce this by
  linking `(note_id, user_id)` to `notes (id, user_id)`, and `(tag_id, user_id)`
  to `tags (id, user_id)`.
- Deleting a note or a tag deletes its links, but not the other side.
- A collection can have many notes. A note is in one collection or none.
- A note can only be in a collection with the same owner. The foreign key
  enforces this by linking `notes (collection_id, user_id)` to
  `collections (id, user_id)`.
- Deleting a collection keeps its notes and clears their `collection_id`. Their
  `updated_at` doesn't change.
- Deleting a user deletes their notes, collections, tags and links.

## Access

Row level security is on for every table, with separate select, insert, update
and delete policies.

| Who | `notes`, `collections`, `tags` and `note_tags` |
|---|---|
| Signed-in user (`authenticated`) | Read, create, update and delete their own |
| Signed-out visitor (`anon`) | No access |

### Sharing links

A collection with a `share_token` can be read by anyone who has its link,
`/shared/<share_token>`, without signing in. They can't change anything.

Signed-out visitors still have no policy on any table. A policy such as "anyone
can read collections that have a token" would let a visitor ask for *every*
shared collection, and its token, without having any link. Instead they can only
call `get_shared_collection(token)`, below, which needs the exact token.

Setting `share_token` to null turns the link off. Deleting the collection does
too.
## Functions and triggers

`get_shared_collection(token text) returns jsonb` returns the one collection whose
`share_token` matches, as `{ name, notes: [{ id, title, body, created_at,
updated_at }] }`, newest edit first. It returns null for an unknown token. It
never returns user ids, tags, collection ids or tokens. It runs with its owner's
rights (`security definer`) so it can read past row level security, with an empty
`search_path`. Only `anon` and `authenticated` may call it.

`set_updated_at()` sets `updated_at` to the current time. It runs before every
update on `collections`, `tags` and `note_tags`, and before every direct update on
`notes`. It skips updates to `notes` that the database makes itself, such as
clearing `collection_id` when a collection is deleted. Each trigger is named after
its table, such as `notes_set_updated_at`.

## Migrations

| File | What it does |
|---|---|
| `20261216184745_create_notes_table.sql` | Creates `notes` |
| `20261216184954_add_notes_owner_read_only.sql` | Adds `user_id` and lets users read their own notes |
| `20261216190639_notes_editing.sql` | Adds `updated_at` and `collection_id`, and lets users edit their own notes |
| `20261216195758_create_collections_table.sql` | Creates `collections` |
| `20261216200545_link_notes_to_collections.sql` | Links `notes.collection_id` to `collections` |
| `20261216211517_keep_note_dates_on_collection_delete.sql` | Keeps `notes.updated_at` when a collection is deleted |
| `20261216212010_create_tags_table.sql` | Creates `tags` |
| `20261216212242_create_note_tags_table.sql` | Creates `note_tags`, which links notes to tags |
| `20261218031347_share_collections_by_link.sql` | Adds `collections.share_token` and `get_shared_collection()` for read-only sharing links |
