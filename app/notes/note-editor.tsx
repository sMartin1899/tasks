"use client";

import { ArrowLeft } from "lucide-react";
import { type FormEvent, useEffect, useState, useTransition } from "react";

import {
  changeNoteTags,
  type Collection,
  createNote,
  deleteNote,
  type Named,
  type Note,
  updateNote,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { selectClassName } from "./select-class-name";
import { applyTagChanges } from "./tag-changes";

export type EditorStatus = { dirty: boolean; pending: boolean };

const OFFLINE =
  "Could not reach the server, so this may not have been saved. Refresh the page to check before trying again.";

function sameIds(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}

// Edits one note, or a new one when `note` is undefined.
export function NoteEditor({
  note,
  startCollectionId,
  startTagIds,
  collections,
  tags,
  onSaved,
  onTagsSaved,
  onDeleted,
  onClose,
  onStatusChange,
}: {
  note: Note | undefined;
  startCollectionId: string | null;
  startTagIds: string[];
  collections: Collection[];
  tags: Named[];
  onSaved: (note: Note) => void;
  onTagsSaved: (noteId: string, tagIds: string[]) => void;
  onDeleted: (noteId: string) => void;
  onClose: () => void;
  onStatusChange: (status: EditorStatus) => void;
}) {
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [collectionId, setCollectionId] = useState(
    note ? note.collection_id : startCollectionId,
  );
  const [tagIds, setTagIds] = useState(note ? note.tag_ids : startTagIds);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Ignore a collection or tags deleted since the editor opened.
  const draftCollectionId = collections.some(({ id }) => id === collectionId)
    ? collectionId
    : null;
  const draftTagIds = tagIds.filter((id) => tags.some((tag) => tag.id === id));
  const sharedCollection = collections.find(
    ({ id, share_token }) => id === draftCollectionId && share_token,
  );

  const noteChanged =
    title !== (note?.title ?? "") ||
    body !== (note?.body ?? "") ||
    (note !== undefined && draftCollectionId !== note.collection_id);
  const tagsChanged = note !== undefined && !sameIds(draftTagIds, note.tag_ids);
  const dirty = noteChanged || tagsChanged;

  useEffect(() => {
    onStatusChange({ dirty, pending });
  }, [dirty, pending, onStatusChange]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function toggleTag(id: string) {
    setTagIds((current) =>
      current.includes(id)
        ? current.filter((tagId) => tagId !== id)
        : [...current, id],
    );
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    const input = { title, body, collection_id: draftCollectionId };
    const tagsBefore = note?.tag_ids ?? [];
    const added = draftTagIds.filter((id) => !tagsBefore.includes(id));
    const removed = tagsBefore.filter((id) => !draftTagIds.includes(id));
    startTransition(async () => {
      try {
        // Changing only the tags leaves the note's last edited time alone.
        let saved = note;
        if (!saved || noteChanged) {
          const result = saved
            ? await updateNote(saved.id, input)
            : await createNote(input);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          const fresh = result.data;
          saved = fresh;
          onSaved(fresh);
          // Show the trimmed title, unless it was edited again while saving.
          setTitle((current) => (current === title ? fresh.title : current));
          // The saved note may have tags that were changed on another device.
          setTagIds((current) =>
            applyTagChanges(fresh.tag_ids, tagsBefore, current),
          );
        }

        if (added.length > 0 || removed.length > 0) {
          const { id, tag_ids: latest } = saved;
          const result = await changeNoteTags(id, added, removed);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          const sent = applyTagChanges(latest, tagsBefore, draftTagIds);
          onTagsSaved(id, result.data);
          setTagIds((current) => applyTagChanges(result.data, sent, current));
        }
      } catch {
        setError(OFFLINE);
      }
    });
  }

  function remove(existing: Note) {
    if (!window.confirm(`Delete "${existing.title}"? This can't be undone.`)) {
      return;
    }
    setError(null);

    startTransition(async () => {
      try {
        const result = await deleteNote(existing.id);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        onDeleted(existing.id);
      } catch {
        setError(
          "Could not reach the server, so the note may not have been deleted. Refresh the page to check.",
        );
      }
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start md:hidden"
        disabled={pending}
        onClick={onClose}
      >
        <ArrowLeft /> Back to notes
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
          value={draftCollectionId ?? ""}
          onChange={(event) => setCollectionId(event.target.value || null)}
          aria-describedby={sharedCollection ? "note-shared" : undefined}
        >
          <option value="">No collection</option>
          {collections.map(({ id, name, share_token }) => (
            <option key={id} value={id}>
              {share_token ? `${name} (shared)` : name}
            </option>
          ))}
        </select>
        {sharedCollection && (
          <p id="note-shared" className="text-xs text-muted-foreground">
            This collection is shared: anyone with its link can read this note.
          </p>
        )}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium leading-none">Tags</legend>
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
                  checked={draftTagIds.includes(id)}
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
          {pending ? "Working…" : dirty ? "Unsaved changes" : note && "Saved"}
        </span>
        {note && (
          <Button
            type="button"
            variant="outline"
            className="ml-auto"
            disabled={pending}
            onClick={() => remove(note)}
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
