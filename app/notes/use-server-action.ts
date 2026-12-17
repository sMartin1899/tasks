"use client";

import { useState, useTransition } from "react";

import type { Result } from "@/app/lib/db";

// Calls a database function from app/lib/db.ts and keeps track of whether it
// is still running and what went wrong.
export function useServerAction() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run<T>(call: () => Promise<Result<T>>, onSuccess: (data: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await call();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        onSuccess(result.data);
      } catch {
        // The server may have made the change before the connection dropped,
        // so retrying straight away could do it twice.
        setError(
          "Could not reach the server, so this may not have been saved. Refresh the page to check before trying again.",
        );
      }
    });
  }

  return { pending, error, setError, run };
}
