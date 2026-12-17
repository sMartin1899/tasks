"use client";

import { useState } from "react";

import type { Named, Result } from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import { NameForm } from "./name-form";
import { selectClassName } from "./select-class-name";
import { useServerAction } from "./use-server-action";

// "all", "none" (notes without one), or the id of a tag.
export type Filter = string;

// A menu that filters notes by tag, with buttons to create, rename and delete
// tags.
export function NameFilter({
  noun,
  label,
  allLabel,
  noneLabel,
  items,
  filter,
  onFilterChange,
  onCreate,
  onRename,
  onDelete,
  onSaved,
  onDeleted,
}: {
  noun: string;
  label: string;
  allLabel: string;
  noneLabel: string;
  items: Named[];
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
  onCreate: (name: string) => Promise<Result<Named>>;
  onRename: (id: string, name: string) => Promise<Result<Named>>;
  onDelete: (id: string) => Promise<Result<null>>;
  onSaved: (item: Named) => void;
  onDeleted: (id: string) => void;
}) {
  const [form, setForm] = useState<"new" | "rename" | null>(null);
  const { pending, error, setError, run } = useServerAction();

  const selected = items.find(({ id }) => id === filter);

  function openForm(next: "new" | "rename" | null) {
    setForm(next);
    setError(null);
  }

  function saved(item: Named) {
    setForm(null);
    onSaved(item);
  }

  function remove(item: Named) {
    const message = `Delete the ${noun} "${item.name}"? Its notes are kept.`;
    if (!window.confirm(message)) return;
    run(
      () => onDelete(item.id),
      () => onDeleted(item.id),
    );
  }

  return (
    <div className="mb-4 grid gap-2">
      <Label htmlFor={`${noun}-filter`}>{label}</Label>
      <select
        id={`${noun}-filter`}
        className={selectClassName}
        value={filter}
        disabled={pending}
        onChange={(event) => {
          openForm(null);
          onFilterChange(event.target.value);
        }}
      >
        <option value="all">{allLabel}</option>
        <option value="none">{noneLabel}</option>
        {items.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>

      {form === "rename" && selected ? (
        <NameForm
          label={`${label} name`}
          submitLabel="Rename"
          initialName={selected.name}
          pending={pending}
          onSubmit={(name) => run(() => onRename(selected.id, name), saved)}
          onCancel={() => openForm(null)}
        />
      ) : form === "new" ? (
        <NameForm
          label={`${label} name`}
          submitLabel="Create"
          pending={pending}
          onSubmit={(name) => run(() => onCreate(name), saved)}
          onCancel={() => openForm(null)}
        />
      ) : (
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => openForm("new")}
          >
            New {noun}
          </Button>
          {selected && (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => openForm("rename")}
              >
                Rename
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => remove(selected)}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
