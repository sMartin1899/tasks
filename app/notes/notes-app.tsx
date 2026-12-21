"use client";

import { Link2, Plus } from "lucide-react";
import { useState } from "react";

import {
  type Collection,
  createCollection,
  createTag,
  deleteCollection,
  deleteTag,
  type Named,
  type Note,
  renameCollection,
  renameTag,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";

import { CollectionSharing } from "./collection-sharing";
import { NameList } from "./name-list";
import { type EditorStatus, NoteEditor } from "./note-editor";
import { NoteResults } from "./note-results";
import { Panel } from "./panel";
import { matchesSearch, SearchField, searchTextOf } from "./search-field";
import { hasAllTags, TagFilter } from "./tag-filter";

const NOTES_PANEL = "notes-panel";

const withoutId = (ids: string[], id: string) => ids.filter((x) => x !== id);

// Adds an item, or replaces the one with the same id, keeping names in order.
function withItem<T extends Named>(items: T[], saved: T) {
  return [...items.filter(({ id }) => id !== saved.id), saved].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

// How many notes each collection or tag has, by id.
function countBy(notes: Note[], idsOf: (note: Note) => (string | null)[]) {
  const counts = new Map<string, number>();
  for (const note of notes) {
    for (const id of idsOf(note)) {
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

// Brings the notes box into view when a note opens in it, for example after
// clicking a result further down the page or on a phone.
function revealNotesPanel() {
  requestAnimationFrame(() => {
    const panel = document.getElementById(NOTES_PANEL);
    if (!panel) return;
    const { top } = panel.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight - 80) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

const CLOSED: EditorStatus = { dirty: false, pending: false };

export function NotesApp({
  initialNotes,
  initialCollections,
  initialTags,
}: {
  initialNotes: Note[];
  initialCollections: Collection[];
  initialTags: Named[];
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [collections, setCollections] = useState(initialCollections);
  const [tags, setTags] = useState(initialTags);
  const [search, setSearch] = useState("");
  // The tag buttons that are pressed.
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  // A note's id, "new" for an unsaved note, or null when the editor is closed.
  const [openId, setOpenId] = useState<string | null>(null);
  // Changes whenever a different note is opened, so the editor starts afresh.
  const [editorKey, setEditorKey] = useState(0);
  const [startTagIds, setStartTagIds] = useState<string[]>([]);
  const [status, setStatus] = useState(CLOSED);

  const openNote = notes.find((note) => note.id === openId);
  const searchText = searchTextOf(search);
  // Ignore a selected tag that is no longer in the list.
  const activeTags = selectedTags.filter((id) =>
    tags.some((tag) => tag.id === id),
  );
  const visibleNotes = notes.filter(
    (note) =>
      hasAllTags(note.tag_ids, activeTags) && matchesSearch(note, searchText),
  );
  const filtering = searchText !== "" || activeTags.length > 0;

  // A new note starts with the tags being filtered by.
  function show(id: string | null) {
    if (status.dirty && !window.confirm("Discard your unsaved changes?")) {
      return;
    }
    setStartTagIds(activeTags);
    setOpenId(id);
    setEditorKey((key) => key + 1);
    setStatus(CLOSED);
    if (id !== null) revealNotesPanel();
  }

  function noteSaved(saved: Note) {
    setNotes((current) => [
      saved,
      ...current.filter(({ id }) => id !== saved.id),
    ]);
    setOpenId(saved.id);
  }

  function noteTagsSaved(noteId: string, tagIds: string[]) {
    setNotes((current) =>
      current.map((note) =>
        note.id === noteId ? { ...note, tag_ids: tagIds } : note,
      ),
    );
  }

  function noteDeleted(noteId: string) {
    setNotes((current) => current.filter(({ id }) => id !== noteId));
    setOpenId(null);
    setStatus(CLOSED);
  }

  function collectionSaved(saved: Collection) {
    setCollections((current) => withItem(current, saved));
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
  }

  function tagDeleted(deletedId: string) {
    setTags((current) => current.filter(({ id }) => id !== deletedId));
    setNotes((current) =>
      current.map((note) => ({
        ...note,
        tag_ids: withoutId(note.tag_ids, deletedId),
      })),
    );
    setSelectedTags((current) => withoutId(current, deletedId));
  }

  return (
    <div className="grid gap-6 md:grid-cols-[22rem_minmax(0,1fr)] md:items-start">
      <div className="grid gap-6">
        <Panel
          id={NOTES_PANEL}
          title={openId === null ? "Notes" : openNote ? "Edit note" : "New note"}
          action={
            openId !== "new" && (
              <Button
                size="sm"
                disabled={status.pending}
                onClick={() => show("new")}
              >
                <Plus /> New note
              </Button>
            )
          }
        >
          {openId === null ? (
            <p className="text-sm text-muted-foreground">
              {notes.length === 0
                ? "You have no notes yet. Click New note to write your first one."
                : "Pick a note from the results to edit or delete it, or create a new one."}
            </p>
          ) : (
            <NoteEditor
              key={editorKey}
              note={openNote}
              startCollectionId={null}
              startTagIds={startTagIds}
              collections={collections}
              tags={tags}
              onSaved={noteSaved}
              onTagsSaved={noteTagsSaved}
              onDeleted={noteDeleted}
              onClose={() => show(null)}
              onStatusChange={setStatus}
            />
          )}
        </Panel>

        <NameList
          id="collections-panel"
          title="Collections"
          noun="collection"
          items={collections}
          counts={countBy(notes, (note) => [note.collection_id])}
          emptyText="You have no collections yet."
          disabled={status.pending}
          onCreate={createCollection}
          onRename={renameCollection}
          onDelete={deleteCollection}
          onSaved={collectionSaved}
          onDeleted={collectionDeleted}
          deleteMessage={(collection) =>
            `Delete the collection "${collection.name}"? Its notes are kept.` +
            (collection.share_token
              ? " Its sharing link will stop working."
              : "")
          }
          renderExtra={(collection, busy) => (
            <details className="group pl-2">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <Link2 aria-hidden className="size-3.5" />
                {collection.share_token ? "Shared with a link" : "Sharing"}
              </summary>
              <div className="mt-1">
                <CollectionSharing
                  collection={collection}
                  disabled={busy}
                  onSaved={collectionSaved}
                />
              </div>
            </details>
          )}
        />

        <NameList
          id="tags-panel"
          title="Tags"
          noun="tag"
          items={tags}
          counts={countBy(notes, (note) => note.tag_ids)}
          emptyText="You have no tags yet."
          disabled={status.pending}
          onCreate={createTag}
          onRename={renameTag}
          onDelete={deleteTag}
          onSaved={(saved) => setTags((current) => withItem(current, saved))}
          onDeleted={tagDeleted}
        />
      </div>

      <div className="grid content-start gap-4">
        <SearchField value={search} onChange={setSearch} />
        <TagFilter
          tags={tags}
          selected={activeTags}
          onChange={setSelectedTags}
        />
        <Panel
          id="results-panel"
          title="Results"
          action={
            <span role="status" className="text-sm text-muted-foreground">
              {filtering
                ? `${visibleNotes.length} of ${notes.length} notes`
                : `${notes.length} ${notes.length === 1 ? "note" : "notes"}`}
            </span>
          }
        >
          {notes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Your notes will appear here.
            </p>
          ) : visibleNotes.length === 0 ? (
            <NoMatches
              search={search.trim()}
              tagNames={tags
                .filter(({ id }) => activeTags.includes(id))
                .map(({ name }) => name)}
              onClearSearch={() => setSearch("")}
              onClearTags={() => setSelectedTags([])}
            />
          ) : (
            <NoteResults
              notes={visibleNotes}
              collections={collections}
              tags={tags}
              openId={openId}
              disabled={status.pending}
              onOpen={(note) => show(note.id)}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

// Shown when the search or tag buttons hide every note, with buttons to undo
// whichever of them is on.
function NoMatches({
  search,
  tagNames,
  onClearSearch,
  onClearTags,
}: {
  search: string;
  tagNames: string[];
  onClearSearch: () => void;
  onClearTags: () => void;
}) {
  const quoted = tagNames.map((name) => `"${name}"`).join(", ");
  const tagPart =
    tagNames.length === 0
      ? ""
      : tagNames.length === 1
        ? ` with the tag ${quoted}`
        : ` with all of the tags ${quoted}`;
  const text = search
    ? `No notes${tagPart} match "${search}".`
    : `No notes${tagPart}.`;

  return (
    <div
      role="status"
      className="grid justify-items-start gap-2 rounded-md border border-dashed p-3"
    >
      <p className="text-sm text-muted-foreground">{text}</p>
      <div className="flex flex-wrap gap-2">
        {search && (
          <Button size="sm" variant="outline" onClick={onClearSearch}>
            Clear search
          </Button>
        )}
        {tagNames.length > 0 && (
          <Button size="sm" variant="outline" onClick={onClearTags}>
            Clear tags
          </Button>
        )}
      </div>
    </div>
  );
}
