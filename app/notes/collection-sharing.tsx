"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";

import {
  type Collection,
  getCollection,
  shareCollection,
  stopSharingCollection,
} from "@/app/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { useServerAction } from "./use-server-action";

const noSubscription = () => () => {};

type CopyStatus = "yes" | "failed" | "changed" | "turned-off";

const COPY_MESSAGES: Record<CopyStatus, string> = {
  yes: "Link copied.",
  failed:
    "Could not copy. The link is selected: press Ctrl+C (Cmd+C on a Mac) to copy it.",
  changed:
    "This link was changed on another device, so the copied one no longer works. The new link is shown above: copy it again.",
  "turned-off":
    "Sharing was turned off on another device, so the copied link no longer works.",
};

// The site's address, such as https://example.com. Empty while rendering on
// the server, where there is no window.
function useOrigin() {
  return useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
}

// A button to share the collection with a read-only link, or, once shared,
// the link with buttons to copy it and to turn it off.
export function CollectionSharing({
  collection,
  disabled,
  onSaved,
}: {
  collection: Collection;
  disabled: boolean;
  onSaved: (collection: Collection) => void;
}) {
  const { pending, error, run } = useServerAction();
  // What happened when the link was last copied.
  const [copied, setCopied] = useState<CopyStatus | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const origin = useOrigin();
  const busy = disabled || pending;

  const token = collection.share_token;
  const link = token ? `${origin}/shared/${token}` : "";

  function share() {
    setCopied(null);
    run(() => shareCollection(collection.id), onSaved);
  }

  function stopSharing() {
    const message =
      "Turn off this link? Anyone who has it will no longer be able to open it.";
    if (!window.confirm(message)) return;
    setCopied(null);
    run(() => stopSharingCollection(collection.id), onSaved);
  }

  async function copy() {
    // Copy straight away: browsers only allow it right after a click.
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      // Some browsers block the clipboard, so select the link instead.
      input.current?.select();
      setCopied("failed");
    }

    // Then check the link wasn't changed or turned off on another device.
    try {
      const current = await getCollection(collection.id);
      if (!current.ok || current.data.share_token === token) return;
      setCopied(current.data.share_token ? "changed" : "turned-off");
      onSaved(current.data);
    } catch {
      // Offline: the copy above still worked, so say nothing more.
    }
  }

  const errorMessage = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );

  if (!token) {
    return (
      <div className="grid justify-items-start gap-1">
        {copied === "turned-off" && (
          <p role="status" className="text-xs text-muted-foreground">
            {COPY_MESSAGES["turned-off"]}
          </p>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={share}>
          <Link2 /> Share with a link
        </Button>
        {errorMessage}
      </div>
    );
  }

  return (
    <div className="grid gap-2 rounded-md border p-2">
      <p className="text-xs text-muted-foreground">
        Anyone with this link can read this collection&apos;s notes, without
        signing in. They can&apos;t change anything.
      </p>
      <div className="flex gap-1">
        <Input
          ref={input}
          readOnly
          aria-label="Sharing link"
          value={link}
          onFocus={(event) => event.target.select()}
          className="h-8 min-w-0 text-xs"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!origin}
          onClick={copy}
          aria-label="Copy link"
        >
          {copied === "yes" ? <Check /> : <Copy />}
        </Button>
      </div>
      <p role="status" className="text-xs text-muted-foreground">
        {copied && COPY_MESSAGES[copied]}
      </p>
      <Button
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={stopSharing}
        className="justify-self-start"
      >
        Stop sharing
      </Button>
      {errorMessage}
    </div>
  );
}
