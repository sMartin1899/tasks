"use client";

import { ArrowLeft, Plus } from "lucide-react";
import {
  type FormEvent,
  useEffect,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import {
  changeNoteTags,
  createCollection,
  createNote,
  createTag,
  deleteCollection,
  deleteNote,
  deleteTag,
  type Named,
  type Note,
  renameCollection,
  renameTag,
  updateNote,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import { type Filter, NameFilter } from "./name-filter";
import { selectClassName } from "./select-class-name";
import { applyTagChanges } from "./tag-changes";

const noSubscription = () => () => {};

// Rendered only in the browser, so it uses the reader's own time zone.
function LocalTime({ value }: { value: string }) {
  const text = useSyncExternalStore(
    noSubscription,
    () =>
      new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    () => "",
  );
  return <time dateTime={value}>{text}</time>;
}

function matches(filter: Filter, ids: string[]) {
  if (filter === "all") return true;
  return filter === "none" ? ids.length === 0 : ids.includes(filter);
}

function sameIds(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}

// Adds an item, or replaces the one with the same id, keeping names in order.
function withItem(items: Named[], saved: Named) {
  return [...items.filter(({ id }) => id !== saved.id), saved].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export function NotesApp({
  initialNotes,
  initialCollections,
  initialTags,
}: {
  initialNotes: Note[];
  initialCollections: Named[];
  initialTags: Named[];
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [collections, setCollections] = useState(initialCollections);
  const [tags, setTags] = useState(initialTags);
  const [collectionFilter, setCollectionFilter] = useState<Filter>("all");
  const [tagFilter, setTagFilter] = useState<Filter>("all");
  // A note's id, "new" for an unsaved note, or null when the editor is closed.
  const [openId, setOpenId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const openNote = notes.find((note) => note.id === openId);
  const noteChanged =
    title !== (openNote?.title ?? "") ||
    body !== (openNote?.body ?? "") ||
    (openNote !== undefined && collectionId !== openNote.collection_id);
  const tagsChanged =
    openNote !== undefined && !sameIds(tagIds, openNote.tag_ids);
  const dirty = openId !== null && (noteChanged || tagsChanged);

  const visibleNotes = notes.filter(
    (note) =>
      matches(collectionFilter, note.collection_id ? [note.collection_id] : []) &&
      matches(tagFilter, note.tag_ids),
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function show(id: string | null, note?: Note) {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setOpenId(id);
    setTitle(note?.title ?? "");
    setBody(note?.body ?? "");
    // A new note starts with the collection and tag being viewed.
    const viewed = (items: Named[], filter: Filter) =>
      items.filter((item) => item.id === filter).map((item) => item.id);
    setCollectionId(
      note
        ? note.collection_id
        : (viewed(collections, collectionFilter)[0] ?? null),
    );
    setTagIds(note ? note.tag_ids : viewed(tags, tagFilter));
    setError(null);
  }

  function collectionSaved(saved: Named) {
    setCollections((current) => withItem(current, saved));
    setCollectionFilter(saved.id);
  }

  function collectionDeleted(deletedId: string) {
    setCollections((current) => current.filter(({ id }) => id !== deletedId));
    setNotes((current) =>
      current.map((note) =>
        note.collection_id === deletedId
          ? { ...note, collection_id: null }
          : note,
      ),
    );
    setCollectionId((current) => (current === deletedId ? null : current));
    setCollectionFilter("all");
  }

  function tagDeleted(deletedId: string) {
    const without = (ids: string[]) => ids.filter((id) => id !== deletedId);
    setTags((current) => current.filter(({ id }) => id !== deletedId));
    setNotes((current) =>
      current.map((note) => ({ ...note, tag_ids: without(note.tag_ids) })),
    );
    setTagIds(without);
    setTagFilter("all");
  }

  function toggleTag(id: string) {
    setTagIds((current) =>
      current.includes(id)
        ? current.filter((tagId) => tagId !== id)
        : [...current, id],
    );
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (openId === null || pending) return;
    setError(null);

    const input = { title, body, collection_id: collectionId };
    const tagsBefore = openNote?.tag_ids ?? [];
    const added = tagIds.filter((id) => !tagsBefore.includes(id));
    const removed = tagsBefore.filter((id) => !tagIds.includes(id));
    startTransition(async () => {
      try {
        // Changing only the tags leaves the note's last edited time alone.
        let saved = openNote;
        if (!saved || noteChanged) {
          const result = saved
            ? await updateNote(saved.id, input)
            : await createNote(input);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          const note = result.data;
          saved = note;
          setNotes((current) => [
            note,
            ...current.filter(({ id }) => id !== note.id),
          ]);
          setOpenId(note.id);
          // Show the trimmed title, unless it was edited again while saving.
          setTitle((current) => (current === title ? note.title : current));
          // The saved note may have tags that were changed on another device.
          setTagIds((current) =>
            applyTagChanges(note.tag_ids, tagsBefore, current),
          );
        }

        if (added.length > 0 || removed.length > 0) {
          const { id, tag_ids: latest } = saved;
          const result = await changeNoteTags(id, added, removed);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          const sent = applyTagChanges(latest, tagsBefore, tagIds);
          setNotes((current) =>
            current.map((note) =>
              note.id === id ? { ...note, tag_ids: result.data } : note,
            ),
          );
          setTagIds((current) => applyTagChanges(result.data, sent, current));
        }
      } catch {
        setError("Could not reach the server. Your changes may not be saved.");
      }
    });
  }

  function remove(note: Note) {
    if (!window.confirm(`Delete "${note.title}"? This can't be undone.`)) {
      return;
    }
    setError(null);

    startTransition(async () => {
      try {
        const result = await deleteNote(note.id);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setNotes((current) => current.filter(({ id }) => id !== note.id));
        setOpenId(null);
      } catch {
        setError("Could not reach the server. The note was not deleted.");
      }
    });
  }

  return (
    <div className="grid gap-8 md:grid-cols-[16rem_minmax(0,1fr)]">
      <section className={cn(openId !== null && "hidden md:block")}>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Your notes</h1>
          <Button size="sm" disabled={pending} onClick={() => show("new")}>
            <Plus /> New
          </Button>
        </div>
        <NameFilter
          noun="collection"
          label="Collection"
          allLabel="All notes"
          noneLabel="No collection"
          items={collections}
          filter={collectionFilter}
          onFilterChange={setCollectionFilter}
          onCreate={createCollection}
          onRename={renameCollection}
          onDelete={deleteCollection}
          onSaved={collectionSaved}
          onDeleted={collectionDeleted}
        />
        <NameFilter
          noun="tag"
          label="Tag"
          allLabel="Any tag"
          noneLabel="No tags"
          items={tags}
          filter={tagFilter}
          onFilterChange={setTagFilter}
          onCreate={createTag}
          onRename={renameTag}
          onDelete={deleteTag}
          onSaved={(saved) => setTags((current) => withItem(current, saved))}
          onDeleted={tagDeleted}
        />
        {visibleNotes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {notes.length === 0 ? "You have no notes yet." : "No notes here."}
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {visibleNotes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  disabled={pending}
                  aria-current={note.id === openId ? "true" : undefined}
                  onClick={() => note.id !== openId && show(note.id, note)}
                  className={cn(
                    "w-full rounded-md px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                    note.id === openId && "bg-accent",
                  )}
                >
                  <span className="block truncate text-sm font-medium">
                    {note.title}
                  </span>
                  <span className="block min-h-4 text-xs text-muted-foreground">
                    <LocalTime value={note.updated_at} />
                  </span>
                  {note.tag_ids.length > 0 && (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {tags
                        .filter(({ id }) => note.tag_ids.includes(id))
                        .map(({ id, name }) => (
                          <span
                            key={id}
                            className="max-w-full truncate rounded bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground"
                          >
                            {name}
                          </span>
                        ))}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openId === null ? (
        <p className="hidden text-sm text-muted-foreground md:block md:pt-2">
          Select a note, or create a new one.
        </p>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start md:hidden"
            disabled={pending}
            onClick={() => show(null)}
          >
            <ArrowLeft /> All notes
          </Button>
          <div className="grid gap-2">
            <Label htmlFor="note-title">Title</Label>
            <Input
              id="note-title"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="note-collection">Collection</Label>
            <select
              id="note-collection"
              className={selectClassName}
              value={collectionId ?? ""}
              onChange={(event) => setCollectionId(event.target.value || null)}
            >
              <option value="">No collection</option>
              {collections.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium leading-none">
              Tags
            </legend>
            {tags.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You have no tags yet. Create one next to your list of notes.
              </p>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {tags.map(({ id, name }) => (
                  <label key={id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={tagIds.includes(id)}
                      onChange={() => toggleTag(id)}
                    />
                    {name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          <div className="grid gap-2">
            <Label htmlFor="note-body">Note</Label>
            <textarea
              id="note-body"
              rows={14}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              className="w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={pending || !dirty}>
              Save
            </Button>
            <span role="status" className="text-sm text-muted-foreground">
              {pending
                ? "Working…"
                : dirty
                  ? "Unsaved changes"
                  : openNote && "Saved"}
            </span>
            {openNote && (
              <Button
                type="button"
                variant="outline"
                className="ml-auto"
                disabled={pending}
                onClick={() => remove(openNote)}
              >
                Delete
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
