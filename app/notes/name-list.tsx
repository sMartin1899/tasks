"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";

import type { Named, Result } from "@/app/lib/db";
import { Button } from "@/components/ui/button";

import { NameForm } from "./name-form";
import { Panel } from "./panel";
import { useServerAction } from "./use-server-action";

// A box listing collections or tags, with buttons to create, rename and
// delete them.
export function NameList<T extends Named>({
  id,
  title,
  noun,
  items,
  counts,
  emptyText,
  disabled,
  onCreate,
  onRename,
  onDelete,
  onSaved,
  onDeleted,
  deleteMessage = (item) =>
    `Delete the ${noun} "${item.name}"? Its notes are kept.`,
  renderExtra,
}: {
  id: string;
  title: string;
  noun: string;
  items: T[];
  // How many notes each item has, by id.
  counts: Map<string, number>;
  emptyText: string;
  disabled: boolean;
  onCreate: (name: string) => Promise<Result<T>>;
  onRename: (id: string, name: string) => Promise<Result<T>>;
  onDelete: (id: string) => Promise<Result<null>>;
  onSaved: (item: T) => void;
  onDeleted: (id: string) => void;
  deleteMessage?: (item: T) => string;
  // More for one item, such as its sharing link, shown under its name.
  renderExtra?: (item: T, busy: boolean) => ReactNode;
}) {
  // "new", or the id of the item being renamed.
  const [form, setForm] = useState<string | null>(null);
  const { pending, error, setError, run } = useServerAction();
  const busy = disabled || pending;

  function openForm(next: string | null) {
    setForm(next);
    setError(null);
  }

  function saved(item: T) {
    setForm(null);
    onSaved(item);
  }

  function remove(item: T) {
    if (!window.confirm(deleteMessage(item))) return;
    run(
      () => onDelete(item.id),
      () => onDeleted(item.id),
    );
  }

  return (
    <Panel
      id={id}
      title={title}
      action={
        form !== "new" && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => openForm("new")}
          >
            <Plus /> New {noun}
          </Button>
        )
      }
    >
      {form === "new" && (
        <NameForm
          label={`New ${noun} name`}
          submitLabel="Create"
          pending={busy}
          onSubmit={(name) => run(() => onCreate(name), saved)}
          onCancel={() => openForm(null)}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        form !== "new" && (
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        )
      ) : (
        <ul className="grid gap-1">
          {items.map((item) => (
            <li key={item.id} className="grid gap-1">
              {form === item.id ? (
                <NameForm
                  label={`New name for "${item.name}"`}
                  submitLabel="Rename"
                  initialName={item.name}
                  pending={busy}
                  onSubmit={(name) => run(() => onRename(item.id, name), saved)}
                  onCancel={() => openForm(null)}
                />
              ) : (
                <div className="flex items-center gap-1 rounded-md py-0.5 pl-2 hover:bg-accent/50">
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {item.name}
                  </span>
                  <span
                    className="text-xs text-muted-foreground"
                    title="Notes"
                  >
                    {counts.get(item.id) ?? 0}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={busy}
                    aria-label={`Rename the ${noun} "${item.name}"`}
                    title="Rename"
                    onClick={() => openForm(item.id)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={busy}
                    aria-label={`Delete the ${noun} "${item.name}"`}
                    title="Delete"
                    onClick={() => remove(item)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              )}
              {form !== item.id && renderExtra?.(item, busy)}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
