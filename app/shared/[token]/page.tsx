import type { Metadata } from "next";
import { Suspense } from "react";

import { getSharedCollection } from "@/app/lib/db";
import { LocalTime } from "@/app/notes/local-time";

export const metadata: Metadata = {
  title: "Shared notes",
  // Keep shared notes out of search engines.
  robots: { index: false, follow: false },
  // Don't pass this page's address, which holds the token, to other sites.
  referrer: "no-referrer",
};

// A read-only view of a shared collection. It works without signing in.
export default function SharedCollectionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground">Loading notes…</p>}
    >
      {params.then(({ token }) => (
        <SharedNotes token={token} />
      ))}
    </Suspense>
  );
}

async function SharedNotes({ token }: { token: string }) {
  const result = await getSharedCollection(token);

  if (!result.ok) {
    return (
      <p role="alert" className="text-destructive">
        {result.error}
      </p>
    );
  }

  const collection = result.data;
  if (!collection) {
    return (
      <div className="grid gap-2">
        <h1 className="text-2xl font-bold">This link doesn&apos;t work</h1>
        <p className="text-muted-foreground">
          The collection may no longer be shared, or the link may be incomplete.
          Ask the person who sent it for a new one.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-bold break-words">{collection.name}</h1>
        <p className="text-sm text-muted-foreground">
          A read-only collection shared with you.{" "}
          {collection.notes.length === 1
            ? "1 note."
            : `${collection.notes.length} notes.`}
        </p>
      </div>

      {collection.notes.length === 0 ? (
        <p className="text-muted-foreground">
          This collection has no notes yet.
        </p>
      ) : (
        <ul className="grid gap-4">
          {collection.notes.map((note) => (
            <li key={note.id}>
              <article className="grid gap-2 rounded-md border p-4">
                <h2 className="text-lg font-semibold break-words">
                  {note.title}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Last edited <LocalTime value={note.updated_at} />
                </p>
                {note.body && (
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {note.body}
                  </p>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
