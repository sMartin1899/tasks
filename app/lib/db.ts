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
};

export type NoteInput = {
  title: string;
  body: string;
  collection_id: string | null;
};

export type Collection = { id: string; name: string };

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const COLUMNS = "id, title, body, created_at, updated_at, collection_id";
const COLLECTION_COLUMNS = "id, name";

function fail(action: string, cause: unknown): { ok: false; error: string } {
  console.error(`Could not ${action}:`, cause);
  return { ok: false, error: `Could not ${action}. Please try again.` };
}

function clean(input: NoteInput) {
  return {
    title: input.title.trim(),
    body: input.body || null,
    collection_id: input.collection_id,
  };
}

const TITLE_REQUIRED = { ok: false, error: "Add a title first." } as const;
const NAME_REQUIRED = { ok: false, error: "Add a name first." } as const;

// Returns null when nobody is signed in.
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error) console.error("Could not check who is signed in:", error);
  return data?.claims.sub ?? null;
}

export async function listNotes(): Promise<Result<Note[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .select(COLUMNS)
    .order("updated_at", { ascending: false });

  return error ? fail("load your notes", error) : { ok: true, data };
}

export async function createNote(input: NoteInput): Promise<Result<Note>> {
  const values = clean(input);
  if (!values.title) return TITLE_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .insert(values)
    .select(COLUMNS)
    .single();

  return error ? fail("create the note", error) : { ok: true, data };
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
    .select(COLUMNS)
    .maybeSingle();

  if (error) return fail("save the note", error);
  if (!data) {
    return {
      ok: false,
      error: "Not saved: this note was deleted, or you are signed out.",
    };
  }
  return { ok: true, data };
}

export async function deleteNote(id: string): Promise<Result<null>> {
  const supabase = await createClient();
  const { error } = await supabase.from("notes").delete().eq("id", id);

  return error ? fail("delete the note", error) : { ok: true, data: null };
}

export async function listCollections(): Promise<Result<Collection[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .select(COLLECTION_COLUMNS)
    .order("name");

  return error ? fail("load your collections", error) : { ok: true, data };
}

export async function createCollection(
  name: string,
): Promise<Result<Collection>> {
  const trimmed = name.trim();
  if (!trimmed) return NAME_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .insert({ name: trimmed })
    .select(COLLECTION_COLUMNS)
    .single();

  return error ? fail("create the collection", error) : { ok: true, data };
}

export async function renameCollection(
  id: string,
  name: string,
): Promise<Result<Collection>> {
  const trimmed = name.trim();
  if (!trimmed) return NAME_REQUIRED;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .update({ name: trimmed })
    .eq("id", id)
    .select(COLLECTION_COLUMNS)
    .maybeSingle();

  if (error) return fail("rename the collection", error);
  if (!data) {
    return {
      ok: false,
      error: "Not renamed: it was deleted, or you are signed out.",
    };
  }
  return { ok: true, data };
}

// The database keeps the collection's notes and clears their collection_id.
export async function deleteCollection(id: string): Promise<Result<null>> {
  const supabase = await createClient();
  const { error } = await supabase.from("collections").delete().eq("id", id);

  return error ? fail("delete the collection", error) : { ok: true, data: null };
}
