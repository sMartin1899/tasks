"use client";

import { type FormEvent, useState, useTransition } from "react";

import {
  type Collection,
  createCollection,
  deleteCollection,
  renameCollection,
  type Result,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { selectClassName } from "./select-class-name";

// "all", "none" (notes without a collection), or a collection's id.
export type Filter = string;

export function CollectionsBar({
  collections,
  filter,
  onFilterChange,
  onSaved,
  onDeleted,
}: {
  collections: Collection[];
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
  onSaved: (collection: Collection) => void;
  onDeleted: (id: string) => void;
}) {
  const [form, setForm] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = collections.find(({ id }) => id === filter);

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
      run(() => renameCollection(selected.id, name), onSaved);
    } else {
      run(() => createCollection(name), onSaved);
    }
  }

  function remove(collection: Collection) {
    const message = `Delete the collection "${collection.name}"? Its notes are kept.`;
    if (!window.confirm(message)) return;
    run(
      () => deleteCollection(collection.id),
      () => onDeleted(collection.id),
    );
  }

  return (
    <div className="mb-4 grid gap-2">
      <Label htmlFor="collection-filter">Collection</Label>
      <select
        id="collection-filter"
        className={selectClassName}
        value={filter}
        disabled={pending}
        onChange={(event) => {
          openForm(null);
          onFilterChange(event.target.value);
        }}
      >
        <option value="all">All notes</option>
        <option value="none">No collection</option>
        {collections.map(({ id, name }) => (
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
            aria-label="Collection name"
            placeholder="Collection name"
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
            New collection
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
