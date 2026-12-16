"use server";

// Every database call lives in this file. The functions run on the server,
// and can be called from both server and client components.
// Row level security limits each one to the signed-in user's own data.

import { createClient } from "@/lib/supabase/server";

export type Note = {
  id: string;
  title: string;
  body: string | null;
  created_at: string;
  updated_at: string;
  collection_id: string | null;
  tag_ids: string[];
};

export type NoteInput = {
  title: string;
  body: string;
  collection_id: string | null;
};

// A collection or a tag.
export type Named = { id: string; name: string };

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const NOTE_COLUMNS =
  "id, title, body, created_at, updated_at, collection_id, note_tags(tag_id)";
const NAMED_COLUMNS = "id, name";

const UNIQUE_VIOLATION = "23505";

const TITLE_REQUIRED = { ok: false, error: "Add a title first." } as const;
const NAME_REQUIRED = { ok: false, error: "Add a name first." } as const;

function fail(action: string, cause: unknown): { ok: false; error: string } {
  console.error(`Could not ${action}:`, cause);
  return { ok: false, error: `Could not ${action}. Please try again.` };
}

// Returns null when nobody is signed in.
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error) console.error("Could not check who is signed in:", error);
  return data?.claims.sub ?? null;
}

// Notes

type NoteRow = Omit<Note, "tag_ids"> & { note_tags: { tag_id: string }[] };

function toNote({ note_tags, ...note }: NoteRow): Note {
  return { ...note, tag_ids: note_tags.map(({ tag_id }) => tag_id) };
}

function clean(input: NoteInput) {
  return {
    title: input.title.trim(),
    body: input.body || null,
    collection_id: input.collection_id,
  };
}

export async function listNotes(): Promise<Result<Note[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .select(NOTE_COLUMNS)
    .order("updated_at", { ascending: false });

  return error
    ? fail("load your notes", error)
    : { ok: true, data: data.map(toNote) };
}

export async function createNote(input: NoteInput): Promise<Result<Note>> {
  const values = clean(input);
  if (!values.title) return TITLE_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .insert(values)
    .select(NOTE_COLUMNS)
    .single();

  return error
    ? fail("create the note", error)
    : { ok: true, data: toNote(data) };
}

export async function updateNote(
  id: string,
  input: NoteInput,
): Promise<Result<Note>> {
  const values = clean(input);
  if (!values.title) return TITLE_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .update(values)
    .eq("id", id)
    .select(NOTE_COLUMNS)
    .maybeSingle();

  if (error) return fail("save the note", error);
  if (!data) {
    return {
      ok: false,
      error: "Not saved: this note was deleted, or you are signed out.",
    };
  }
  return { ok: true, data: toNote(data) };
}

export async function deleteNote(id: string): Promise<Result<null>> {
  const supabase = await createClient();
  const { error } = await supabase.from("notes").delete().eq("id", id);

  return error ? fail("delete the note", error) : { ok: true, data: null };
}

// Adds and removes only the tags given, so changes made on another device are
// kept. Returns all the note's tags afterwards.
export async function changeNoteTags(
  noteId: string,
  added: string[],
  removed: string[],
): Promise<Result<string[]>> {
  const supabase = await createClient();

  // Add first: if a step fails, the note never ends up with tags missing.
  if (added.length > 0) {
    const { error } = await supabase.from("note_tags").upsert(
      added.map((tag_id) => ({ note_id: noteId, tag_id })),
      { onConflict: "note_id,tag_id", ignoreDuplicates: true },
    );
    if (error) return fail("save the note's tags", error);
  }

  if (removed.length > 0) {
    const { error } = await supabase
      .from("note_tags")
      .delete()
      .eq("note_id", noteId)
      .in("tag_id", removed);
    if (error) return fail("save the note's tags", error);
  }

  const { data, error } = await supabase
    .from("note_tags")
    .select("tag_id")
    .eq("note_id", noteId);

  return error
    ? fail("load the note's tags", error)
    : { ok: true, data: data.map(({ tag_id }) => tag_id) };
}

// Collections and tags have the same columns, so they share these functions.

type NamedTable = "collections" | "tags";

const NOUN = { collections: "collection", tags: "tag" } as const;

async function listNamed(table: NamedTable): Promise<Result<Named[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .select(NAMED_COLUMNS)
    .order("name");

  return error ? fail(`load your ${table}`, error) : { ok: true, data };
}

async function createNamed(
  table: NamedTable,
  name: string,
): Promise<Result<Named>> {
  const trimmed = name.trim();
  if (!trimmed) return NAME_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .insert({ name: trimmed })
    .select(NAMED_COLUMNS)
    .single();

  if (error?.code === UNIQUE_VIOLATION) return nameTaken(table);
  return error
    ? fail(`create the ${NOUN[table]}`, error)
    : { ok: true, data };
}

async function renameNamed(
  table: NamedTable,
  id: string,
  name: string,
): Promise<Result<Named>> {
  const trimmed = name.trim();
  if (!trimmed) return NAME_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .update({ name: trimmed })
    .eq("id", id)
    .select(NAMED_COLUMNS)
    .maybeSingle();

  if (error?.code === UNIQUE_VIOLATION) return nameTaken(table);
  if (error) return fail(`rename the ${NOUN[table]}`, error);
  if (!data) {
    return {
      ok: false,
      error: "Not renamed: it was deleted, or you are signed out.",
    };
  }
  return { ok: true, data };
}

async function deleteNamed(
  table: NamedTable,
  id: string,
): Promise<Result<null>> {
  const supabase = await createClient();
  const { error } = await supabase.from(table).delete().eq("id", id);

  return error
    ? fail(`delete the ${NOUN[table]}`, error)
    : { ok: true, data: null };
}

function nameTaken(table: NamedTable): { ok: false; error: string } {
  return {
    ok: false,
    error: `You already have a ${NOUN[table]} with that name.`,
  };
}

// Collections

export async function listCollections() {
  return listNamed("collections");
}

export async function createCollection(name: string) {
  return createNamed("collections", name);
}

export async function renameCollection(id: string, name: string) {
  return renameNamed("collections", id, name);
}

// The database keeps the collection's notes and clears their collection_id.
export async function deleteCollection(id: string) {
  return deleteNamed("collections", id);
}

// Tags

export async function listTags() {
  return listNamed("tags");
}

export async function createTag(name: string) {
  return createNamed("tags", name);
}

export async function renameTag(id: string, name: string) {
  return renameNamed("tags", id, name);
}

// The database keeps the tag's notes and removes the tag from them.
export async function deleteTag(id: string) {
  return deleteNamed("tags", id);
}
