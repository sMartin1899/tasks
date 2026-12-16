"use client";

import { type FormEvent, useState, useTransition } from "react";

import type { Named, Result } from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { selectClassName } from "./select-class-name";

// "all", "none" (notes without one), or the id of a collection or tag.
export type Filter = string;

// A menu that filters notes by collection or tag, with buttons to create,
// rename and delete them.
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
  noun: "collection" | "tag";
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
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = items.find(({ id }) => id === filter);

  function openForm(next: "new" | "rename" | null) {
    setForm(next);
    setName(next === "rename" && selected ? selected.name : "");
    setError(null);
  }

  function run<T>(call: () => Promise<Result<T>>, onSuccess: (data: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await call();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setForm(null);
        onSuccess(result.data);
      } catch {
        setError("Could not reach the server. Nothing was changed.");
      }
    });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (form === "rename" && selected) {
      run(() => onRename(selected.id, name), onSaved);
    } else {
      run(() => onCreate(name), onSaved);
    }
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

      {form ? (
        <form onSubmit={save} className="grid gap-2">
          <Input
            required
            autoFocus
            aria-label={`${label} name`}
            placeholder={`${label} name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {form === "new" ? "Create" : "Rename"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => openForm(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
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
