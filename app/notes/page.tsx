import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUserId, listNotes } from "@/app/lib/db";

import { NotesApp } from "./notes-app";

export const metadata: Metadata = {
  title: "Your notes",
};

async function Notes() {
  const userId = await getCurrentUserId();

  if (!userId) {
    redirect("/auth/login");
  }

  const result = await listNotes();

  if (!result.ok) {
    return (
      <p role="alert" className="text-destructive">
        {result.error}
      </p>
    );
  }

  // The key resets the editor if a different user signs in.
  return <NotesApp key={userId} initialNotes={result.data} />;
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
