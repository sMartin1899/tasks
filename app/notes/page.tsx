import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  getCurrentUserId,
  listCollections,
  listNotes,
  listTags,
} from "@/app/lib/db";

import { NotesApp } from "./notes-app";

export const metadata: Metadata = {
  title: "Your notes",
};

function LoadError({ message }: { message: string }) {
  return (
    <p role="alert" className="text-destructive">
      {message}
    </p>
  );
}

async function Notes() {
  const userId = await getCurrentUserId();

  if (!userId) {
    redirect("/auth/login");
  }

  const [notes, collections, tags] = await Promise.all([
    listNotes(),
    listCollections(),
    listTags(),
  ]);

  if (!notes.ok) return <LoadError message={notes.error} />;
  if (!collections.ok) return <LoadError message={collections.error} />;
  if (!tags.ok) return <LoadError message={tags.error} />;

  // The key resets the editor if a different user signs in.
  return (
    <NotesApp
      key={userId}
      initialNotes={notes.data}
      initialCollections={collections.data}
      initialTags={tags.data}
    />
  );
}

export default function NotesPage() {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground">Loading notes…</p>}
    >
      <Notes />
    </Suspense>
  );
}
