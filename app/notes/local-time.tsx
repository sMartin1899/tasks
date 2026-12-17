"use client";

import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

// Rendered only in the browser, so it uses the reader's own time zone.
export function LocalTime({ value }: { value: string }) {
  const text = useSyncExternalStore(
    noSubscription,
    () =>
      new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    () => "",
  );
  return <time dateTime={value}>{text}</time>;
}
