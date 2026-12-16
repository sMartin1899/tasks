// Returns the latest saved tags, with the changes made between `before` and
// `draft` applied on top. Tags changed on another device are kept.
export function applyTagChanges(
  latest: string[],
  before: string[],
  draft: string[],
) {
  const kept = latest.filter((id) => draft.includes(id) || !before.includes(id));
  const added = draft.filter(
    (id) => !before.includes(id) && !latest.includes(id),
  );
  return [...kept, ...added];
}
