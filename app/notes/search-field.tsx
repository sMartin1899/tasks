"use client";

import { Search, X } from "lucide-react";

import type { Note } from "@/app/lib/db";
import { Input } from "@/components/ui/input";

// True when the note's title or body contains the search text, ignoring case.
export function matchesSearch(note: Note, search: string) {
  const text = search.trim().toLowerCase();
  if (text === "") return true;
  return (
    note.title.toLowerCase().includes(text) ||
    (note.body ?? "").toLowerCase().includes(text)
  );
}

// A search box for note titles and bodies, with a button to clear it.
export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="search" className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label="Search notes"
        placeholder="Search note titles and text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onChange("");
        }}
        className="pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {value !== "" && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
