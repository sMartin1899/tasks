"use client";

import { ChevronRight, Link2, Plus } from "lucide-react";
import { useState } from "react";

import {
  type Collection,
  createCollection,
  deleteCollection,
  type Named,
  type Note,
  renameCollection,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { CollectionSharing } from "./collection-sharing";
import { LocalTime } from "./local-time";
import { NameForm } from "./name-form";
import { useServerAction } from "./use-server-action";

// The id of the group for notes without a collection.
export const UNCOLLECTED = "none";

export function groupOf(note: Note) {
  return note.collection_id ?? UNCOLLECTED;
}

// "search" while searching (with or without a tag filter), "tag" while only
// filtering by tag, and "off" when every note is listed.
export type FilterMode = "off" | "tag" | "search";

// The notes in each group, keyed by group id, sorted through once.
function byGroup(notes: Note[]) {
  const groups = new Map<string, Note[]>();
  for (const note of notes) {
    const group = groups.get(groupOf(note));
    if (group) group.push(note);
    else groups.set(groupOf(note), [note]);
  }
  return groups;
}

// Collections as groups that expand to show their notes, then a group for
// notes without a collection.
export function NotesSidebar({
  notes,
  allNotes,
  collections,
  tags,
  openId,
  expanded,
  filterMode,
  disabled,
  onToggle,
  onOpen,
  onNewNote,
  onCollectionSaved,
  onCollectionDeleted,
}: {
  // The notes that match the search and tag filter, and all notes.
  notes: Note[];
  allNotes: Note[];
  collections: Collection[];
  tags: Named[];
  openId: string | null;
  expanded: string[];
  // While filtering, only groups with matching notes show. While searching,
  // they are also all open and can't be closed.
  filterMode: FilterMode;
  disabled: boolean;
  onToggle: (groupId: string) => void;
  onOpen: (note: Note) => void;
  onNewNote: (collectionId: string) => void;
  onCollectionSaved: (collection: Collection) => void;
  onCollectionDeleted: (id: string) => void;
}) {
  // "new", or the id of the collection being renamed.
  const [form, setForm] = useState<string | null>(null);
  const searching = filterMode === "search";
  const filtering = filterMode !== "off";
  // A collection created during the current search or tag filter. It has no
  // notes yet, but stays visible so it doesn't look as if creating it failed.
  const [created, setCreated] = useState<string | null>(null);
  const [wasFiltering, setWasFiltering] = useState(filtering);
  if (wasFiltering !== filtering) {
    setWasFiltering(filtering);
    if (!filtering) setCreated(null);
  }
  const { pending, error, setError, run } = useServerAction();
  const busy = disabled || pending;
  const visibleByGroup = byGroup(notes);
  const allByGroup = byGroup(allNotes);

  const groups: (Collection & { isCollection: boolean })[] = [
    ...collections.map((collection) => ({ ...collection, isCollection: true })),
    {
      id: UNCOLLECTED,
      name: "Uncollected",
      share_token: null,
      isCollection: false,
    },
  ].filter(
    (group) =>
      !filtering ||
      group.id === form ||
      group.id === created ||
      visibleByGroup.has(group.id),
  );

  function openForm(next: string | null) {
    setForm(next);
    setError(null);
  }

  function saved(collection: Collection) {
    if (form === "new" && filtering) setCreated(collection.id);
    setForm(null);
    onCollectionSaved(collection);
  }

  function remove(collection: Collection) {
    const message =
      `Delete the collection "${collection.name}"? Its notes are kept.` +
      (collection.share_token ? " Its sharing link will stop working." : "");
    if (!window.confirm(message)) return;
    run(
      () => deleteCollection(collection.id),
      () => onCollectionDeleted(collection.id),
    );
  }

  return (
    <nav aria-label="Collections" className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Collections</h2>
        {form !== "new" && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => openForm("new")}
          >
            <Plus /> New collection
          </Button>
        )}
      </div>
      {form === "new" && (
        <NameForm
          label="Collection name"
          submitLabel="Create"
          pending={busy}
          onSubmit={(name) => run(() => createCollection(name), saved)}
          onCancel={() => openForm(null)}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {searching && notes.length > 0 && (
        <p className="px-2 text-xs text-muted-foreground">
          Showing matching notes. Clear the search to open and close groups.
        </p>
      )}

      <ul className="grid gap-1">
        {groups.map((group) => {
          const groupNotes = visibleByGroup.get(group.id) ?? [];
          const open = searching || expanded.includes(group.id);
          const contentId = `group-${group.id}`;

          return (
            <li key={group.id}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={contentId}
                disabled={searching}
                title={
                  searching
                    ? "Clear the search to open and close groups"
                    : undefined
                }
                onClick={() => onToggle(group.id)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent"
              >
                <ChevronRight
                  aria-hidden
                  className={cn(
                    "size-4 shrink-0 transition-transform",
                    open && "rotate-90",
                  )}
                />
                <span className="min-w-0 flex-1 truncate">{group.name}</span>
                {group.share_token && (
                  <Link2
                    role="img"
                    aria-label="Shared with a link"
                    className="size-4 shrink-0 text-muted-foreground"
                  >
                    <title>Shared with a link</title>
                  </Link2>
                )}
                <span className="text-xs text-muted-foreground">
                  {groupNotes.length}
                </span>
              </button>

              {open && (
                <div
                  id={contentId}
                  className="ml-4 mt-1 grid gap-1 border-l pl-2"
                >
                  {group.isCollection &&
                    (form === group.id ? (
                      <NameForm
                        label="Collection name"
                        submitLabel="Rename"
                        initialName={group.name}
                        pending={busy}
                        onSubmit={(name) =>
                          run(() => renameCollection(group.id, name), saved)
                        }
                        onCancel={() => openForm(null)}
                      />
                    ) : (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => openForm(group.id)}
                        >
                          Rename
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => remove(group)}
                        >
                          Delete
                        </Button>
                      </div>
                    ))}
                  {group.isCollection && form !== group.id && (
                    <CollectionSharing
                      collection={group}
                      disabled={busy}
                      onSaved={onCollectionSaved}
                    />
                  )}

                  {groupNotes.length === 0 ? (
                    <EmptyGroup
                      isCollection={group.isCollection}
                      hasNotes={allByGroup.has(group.id)}
                      noNotesAtAll={allNotes.length === 0}
                      disabled={disabled}
                      onNewNote={() => onNewNote(group.id)}
                    />
                  ) : (
                    <ul className="grid gap-1">
                      {groupNotes.map((note) => (
                        <li key={note.id}>
                          <NoteButton
                            note={note}
                            tags={tags}
                            current={note.id === openId}
                            disabled={disabled}
                            onOpen={onOpen}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// What an open group shows when none of its notes are listed.
function EmptyGroup({
  isCollection,
  hasNotes,
  noNotesAtAll,
  disabled,
  onNewNote,
}: {
  isCollection: boolean;
  hasNotes: boolean;
  noNotesAtAll: boolean;
  disabled: boolean;
  onNewNote: () => void;
}) {
  // With no notes at all, the page already says so above the sidebar.
  if (!isCollection && noNotesAtAll) return null;

  const text = hasNotes
    ? "None of the notes here match your search or tag filter."
    : isCollection
      ? "This collection has no notes yet."
      : "Every note is in a collection.";

  return (
    <div className="grid justify-items-start gap-1 px-2 py-1">
      <p className="text-sm text-muted-foreground">{text}</p>
      {isCollection && !hasNotes && (
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={onNewNote}
        >
          <Plus /> New note here
        </Button>
      )}
    </div>
  );
}

function NoteButton({
  note,
  tags,
  current,
  disabled,
  onOpen,
}: {
  note: Note;
  tags: Named[];
  current: boolean;
  disabled: boolean;
  onOpen: (note: Note) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-current={current ? "true" : undefined}
      onClick={() => !current && onOpen(note)}
      className={cn(
        "w-full rounded-md px-2 py-1.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        current && "bg-accent",
      )}
    >
      <span className="block truncate text-sm font-medium">{note.title}</span>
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
  );
}
