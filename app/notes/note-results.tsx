"use client";

import { Folder } from "lucide-react";

import type { Collection, Named, Note } from "@/app/lib/db";
import { cn } from "@/lib/utils";

import { LocalTime } from "./local-time";

// The notes that match the search and the selected tags, newest first.
export function NoteResults({
  notes,
  collections,
  tags,
  openId,
  disabled,
  onOpen,
}: {
  notes: Note[];
  collections: Collection[];
  tags: Named[];
  openId: string | null;
  disabled: boolean;
  onOpen: (note: Note) => void;
}) {
  return (
    <ul aria-label="Notes" className="grid gap-2">
      {notes.map((note) => (
        <li key={note.id}>
          <NoteButton
            note={note}
            collection={
              collections.find(({ id }) => id === note.collection_id) ?? null
            }
            tags={tags}
            current={note.id === openId}
            disabled={disabled}
            onOpen={onOpen}
          />
        </li>
      ))}
    </ul>
  );
}

function NoteButton({
  note,
  collection,
  tags,
  current,
  disabled,
  onOpen,
}: {
  note: Note;
  collection: Collection | null;
  tags: Named[];
  current: boolean;
  disabled: boolean;
  onOpen: (note: Note) => void;
}) {
  const preview = (note.body ?? "").trim().split("\n")[0];

  return (
    <button
      type="button"
      disabled={disabled}
      aria-current={current ? "true" : undefined}
      onClick={() => !current && onOpen(note)}
      className={cn(
        "grid w-full gap-1 rounded-lg border px-3 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        current && "border-primary bg-accent",
      )}
    >
      <span className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-medium">
          {note.title}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          <LocalTime value={note.updated_at} />
        </span>
      </span>
      {preview && (
        <span className="truncate text-sm text-muted-foreground">
          {preview}
        </span>
      )}
      {(collection || note.tag_ids.length > 0) && (
        <span className="flex flex-wrap items-center gap-1">
          {collection && (
            <span className="mr-1 inline-flex max-w-full items-center gap-1 text-xs text-muted-foreground">
              <Folder aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">Collection:</span>
              <span className="truncate">{collection.name}</span>
            </span>
          )}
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
