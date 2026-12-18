"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import {
  createTag,
  deleteTag,
  type Collection,
  type Named,
  type Note,
  renameTag,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { type Filter, NameFilter } from "./name-filter";
import { type EditorStatus, NoteEditor } from "./note-editor";
import {
  type FilterMode,
  groupOf,
  NotesSidebar,
  UNCOLLECTED,
} from "./notes-sidebar";
import { matchesSearch, SearchField, searchTextOf } from "./search-field";

const withId = (ids: string[], id: string) =>
  ids.includes(id) ? ids : [...ids, id];
const withoutId = (ids: string[], id: string) => ids.filter((x) => x !== id);

function matches(filter: Filter, ids: string[]) {
  if (filter === "all") return true;
  return filter === "none" ? ids.length === 0 : ids.includes(filter);
}

// Adds an item, or replaces the one with the same id, keeping names in order.
function withItem<T extends Named>(items: T[], saved: T) {
  return [...items.filter(({ id }) => id !== saved.id), saved].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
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
  const [tagFilter, setTagFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  // Groups open in the sidebar, and the collection last opened there.
  const [expanded, setExpanded] = useState<string[]>([UNCOLLECTED]);
  const [viewedCollection, setViewedCollection] = useState<string | null>(null);
  // A note's id, "new" for an unsaved note, or null when the editor is closed.
  const [openId, setOpenId] = useState<string | null>(null);
  // Changes whenever a different note is opened, so the editor starts afresh.
  const [editorKey, setEditorKey] = useState(0);
  const [start, setStart] = useState({
    collectionId: null as string | null,
    tagIds: [] as string[],
  });
  const [status, setStatus] = useState(CLOSED);

  const openNote = notes.find((note) => note.id === openId);
  const searchText = searchTextOf(search);
  // The tag being filtered by, or null. A filter for a tag that is no longer
  // in the list counts as no filter, so it can't hide every note.
  const filterTag = tags.find(({ id }) => id === tagFilter) ?? null;
  const activeTagFilter = tagFilter === "none" || filterTag ? tagFilter : "all";
  const filterMode: FilterMode =
    searchText !== "" ? "search" : activeTagFilter !== "all" ? "tag" : "off";
  const visibleNotes = notes.filter(
    (note) =>
      matches(activeTagFilter, note.tag_ids) && matchesSearch(note, searchText),
  );

  // A new note starts in startCollection (by default the collection being
  // viewed) and with the tag being viewed.
  function show(id: string | null, startCollection = viewedCollection) {
    if (status.dirty && !window.confirm("Discard your unsaved changes?")) {
      return;
    }
    const isKnown = (items: Named[], id: string | null) =>
      items.some((item) => item.id === id);
    setStart({
      collectionId: isKnown(collections, startCollection)
        ? startCollection
        : null,
      tagIds: isKnown(tags, tagFilter) ? [tagFilter] : [],
    });
    setOpenId(id);
    setEditorKey((key) => key + 1);
    setStatus(CLOSED);
  }

  function toggleGroup(groupId: string) {
    if (expanded.includes(groupId)) {
      setExpanded(withoutId(expanded, groupId));
      if (viewedCollection === groupId) setViewedCollection(null);
    } else {
      setExpanded(withId(expanded, groupId));
      setViewedCollection(groupId === UNCOLLECTED ? null : groupId);
    }
  }

  function noteSaved(saved: Note) {
    setNotes((current) => [
      saved,
      ...current.filter(({ id }) => id !== saved.id),
    ]);
    setOpenId(saved.id);
    // Keep the saved note visible in the sidebar.
    setExpanded((current) => withId(current, groupOf(saved)));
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
    setExpanded((current) => withId(current, saved.id));
    setViewedCollection(saved.id);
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
    setExpanded((current) => withoutId(current, deletedId));
    setViewedCollection((current) => (current === deletedId ? null : current));
  }

  function tagDeleted(deletedId: string) {
    setTags((current) => current.filter(({ id }) => id !== deletedId));
    setNotes((current) =>
      current.map((note) => ({
        ...note,
        tag_ids: withoutId(note.tag_ids, deletedId),
      })),
    );
    setTagFilter("all");
  }

  return (
    <div className="grid gap-6">
      {/* On phones an open note hides the sidebar, so hide its search too. */}
      <div className={cn(openId !== null && "hidden md:block")}>
        <SearchField value={search} onChange={setSearch} />
      </div>
      <div className="grid gap-8 md:grid-cols-[18rem_minmax(0,1fr)]">
        <section className={cn(openId !== null && "hidden md:block")}>
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold">Your notes</h1>
            <Button
              size="sm"
              disabled={status.pending}
              onClick={() => show("new")}
            >
              <Plus /> New
            </Button>
          </div>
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
          {notes.length === 0 ? (
            <p className="mb-2 text-sm text-muted-foreground">
              You have no notes yet. Click New to write your first one.
            </p>
          ) : (
            visibleNotes.length === 0 && (
              <NoMatches
                search={search.trim()}
                tagName={filterTag?.name ?? null}
                untaggedOnly={activeTagFilter === "none"}
                onClearSearch={() => setSearch("")}
                onClearTagFilter={() => setTagFilter("all")}
              />
            )
          )}
          <NotesSidebar
            notes={visibleNotes}
            allNotes={notes}
            collections={collections}
            tags={tags}
            openId={openId}
            expanded={expanded}
            filterMode={filterMode}
            disabled={status.pending}
            onToggle={toggleGroup}
            onOpen={(note) => show(note.id)}
            onNewNote={(collectionId) => show("new", collectionId)}
            onCollectionSaved={collectionSaved}
            onCollectionDeleted={collectionDeleted}
          />
        </section>

        {openId === null ? (
          <p className="hidden text-sm text-muted-foreground md:block md:pt-2">
            Select a note, or create a new one.
          </p>
        ) : (
          <NoteEditor
            key={editorKey}
            note={openNote}
            startCollectionId={start.collectionId}
            startTagIds={start.tagIds}
            collections={collections}
            tags={tags}
            onSaved={noteSaved}
            onTagsSaved={noteTagsSaved}
            onDeleted={noteDeleted}
            onClose={() => show(null)}
            onStatusChange={setStatus}
          />
        )}
      </div>
    </div>
  );
}

// Shown when the search or tag filter hides every note, with buttons to undo
// whichever of them is on.
function NoMatches({
  search,
  tagName,
  untaggedOnly,
  onClearSearch,
  onClearTagFilter,
}: {
  search: string;
  tagName: string | null;
  untaggedOnly: boolean;
  onClearSearch: () => void;
  onClearTagFilter: () => void;
}) {
  const tagPart = tagName
    ? ` with the tag "${tagName}"`
    : untaggedOnly
      ? " without tags"
      : "";
  const text = search
    ? `No notes${tagPart} match "${search}".`
    : untaggedOnly
      ? "All your notes have tags."
      : tagName
        ? `No notes have the tag "${tagName}".`
        : "No notes match.";
  const tagFiltering = tagName !== null || untaggedOnly;

  return (
    <div
      role="status"
      className="mb-3 grid justify-items-start gap-2 rounded-md border border-dashed p-3"
    >
      <p className="text-sm text-muted-foreground">{text}</p>
      <div className="flex flex-wrap gap-2">
        {search && (
          <Button size="sm" variant="outline" onClick={onClearSearch}>
            Clear search
          </Button>
        )}
        {tagFiltering && (
          <Button size="sm" variant="outline" onClick={onClearTagFilter}>
            Clear tag filter
          </Button>
        )}
      </div>
    </div>
  );
}
