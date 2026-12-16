"use client";

import { ArrowLeft, Plus } from "lucide-react";
import {
  type FormEvent,
  useEffect,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import { createNote, deleteNote, type Note, updateNote } from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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

export function NotesApp({ initialNotes }: { initialNotes: Note[] }) {
  const [notes, setNotes] = useState(initialNotes);
  // A note's id, "new" for an unsaved note, or null when the editor is closed.
  const [openId, setOpenId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const openNote = notes.find((note) => note.id === openId);
  const dirty =
    openId !== null &&
    (title !== (openNote?.title ?? "") || body !== (openNote?.body ?? ""));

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
    setError(null);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (openId === null || pending) return;
    setError(null);

    startTransition(async () => {
      try {
        const result =
          openId === "new"
            ? await createNote({ title, body })
            : await updateNote(openId, { title, body });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        const saved = result.data;
        setNotes((current) => [
          saved,
          ...current.filter((note) => note.id !== saved.id),
        ]);
        setOpenId(saved.id);
        // Show the trimmed title, unless it was edited again while saving.
        setTitle((current) => (current === title ? saved.title : current));
      } catch {
        setError("Could not reach the server. Your changes are not saved.");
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
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have no notes yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {notes.map((note) => (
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
