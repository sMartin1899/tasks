"use client";

import { Check } from "lucide-react";

import type { Named } from "@/app/lib/db";
import { cn } from "@/lib/utils";

// True when the note has every selected tag.
export function hasAllTags(noteTagIds: string[], selected: string[]) {
  return selected.every((id) => noteTagIds.includes(id));
}

// Every tag as a button. Pressed tags filter the notes to those that have
// all of them.
export function TagFilter({
  tags,
  selected,
  onChange,
}: {
  tags: Named[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  if (tags.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Tags you create appear here, to filter your notes.
      </p>
    );
  }

  function toggle(id: string) {
    onChange(
      selected.includes(id)
        ? selected.filter((tagId) => tagId !== id)
        : [...selected, id],
    );
  }

  return (
    <div
      role="group"
      aria-label="Filter by tags"
      className="flex flex-wrap items-center gap-2"
    >
      {tags.map(({ id, name }) => {
        const pressed = selected.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={pressed}
            onClick={() => toggle(id)}
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              pressed
                ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-background hover:bg-accent",
            )}
          >
            {pressed && <Check aria-hidden className="size-3.5 shrink-0" />}
            <span className="truncate">{name}</span>
          </button>
        );
      })}
      {selected.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([])}
          className="rounded-sm px-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          Clear tags
        </button>
      )}
    </div>
  );
}
