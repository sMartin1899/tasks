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

Indexes: `user_id`. The pair (`id`, `user_id`) is unique, so that `notes` can
reference it.

## Relationships

- A user can have many notes and many collections. Each note and each
  collection belongs to exactly one user.
- A collection can have many notes. A note is in one collection or none.
- A note can only be in a collection with the same owner. The foreign key
  enforces this by linking `notes (collection_id, user_id)` to
  `collections (id, user_id)`.
- Deleting a collection keeps its notes and clears their `collection_id`. Their
  `updated_at` doesn't change.
- Deleting a user deletes their notes and collections.

## Access

Row level security is on for both tables, with separate select, insert, update
and delete policies.

| Who | `notes` | `collections` |
|---|---|---|
| Signed-in user (`authenticated`) | Read, create, update and delete their own | Read, create, update and delete their own |
| Signed-out visitor (`anon`) | No access | No access |

## Functions and triggers

`set_updated_at()` sets `updated_at` to the current time. It runs before every
update on `collections` (`collections_set_updated_at`), and before every direct
update on `notes` (`notes_set_updated_at`). It skips updates to `notes` that the
database makes itself, such as clearing `collection_id` when a collection is
deleted.

## Migrations

| File | What it does |
|---|---|
| `20261216184745_create_notes_table.sql` | Creates `notes` |
| `20261216184954_add_notes_owner_read_only.sql` | Adds `user_id` and lets users read their own notes |
| `20261216190639_notes_editing.sql` | Adds `updated_at` and `collection_id`, and lets users edit their own notes |
| `20261216195758_create_collections_table.sql` | Creates `collections` |
| `20261216200545_link_notes_to_collections.sql` | Links `notes.collection_id` to `collections` |
| `20261216211517_keep_note_dates_on_collection_delete.sql` | Keeps `notes.updated_at` when a collection is deleted |

## Not created yet

`tags` and `note_tags` are planned but don't exist.
