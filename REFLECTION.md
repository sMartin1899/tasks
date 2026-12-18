# Reflection

## PR #1: Add collections to the notes page

**Command:** `/code-refactoring:refactor-clean`, a third-party command by
wshobson. The original `wshobson/commands` repository is archived, so I used the
maintained version from `wshobson/agents`.
**Run on:** the diff of PR #1 (`master...collections`), before merging.

### Finding

Deleting a collection changed `updated_at`, the "last edited" time, on every note
in it. Nobody had edited those notes, but they jumped to the top of the list after
a refresh.

Where: `supabase/migrations/20261216200545_link_notes_to_collections.sql`, line 11.

### My notes

I chose to fix this one first because it is more important than the smaller
findings (the "All notes" button label and a repeated check).

- This would be important in case auditing would need to be made on when
  particular tasks were added.
- It would also create an unnecessary use of re-writing information that does not
  need to be rewritten.

### Change made

- **Cause:** when a collection is deleted, the database clears `collection_id` on
  its notes. That counts as an update, so the trigger that sets `updated_at` ran.
- **Fix:** a new migration,
  `20261216211517_keep_note_dates_on_collection_delete.sql`, makes the trigger skip
  updates that the database makes itself. `updated_at` is no longer rewritten. Each
  note still gets one necessary change: its `collection_id` is cleared.
- **Not affected:** `created_at`, which records when a note was added, was already
  correct. The problem was only with `updated_at`.
- **Tested** on a temporary local database: the check failed before the fix and
  passes after it. Editing a note, or moving it in or out of a collection by hand,
  still changes `updated_at`.

## PR #2: Add tags to the notes page

**Command:** `/code-refactoring:refactor-clean`, the same third-party command as
for PR #1.
**Run on:** the diff of PR #2 (`master...tags`), before merging.

### Finding

Editing only a note's text could remove a tag added on another device. For
example, with a note open on a laptop, I add the tag "Urgent" to it on my phone.
When I then fix a typo on the laptop and save, "Urgent" disappears, with no
warning.

Where: `app/notes/notes-app.tsx`, line 193, in commit `521db14`.

### My notes

I had not thought of this problem before the review, but I can see how important
it might be.

### Why it matters

- The app is meant to work from any device, so having the same note open in two
  places is normal use.
- Nothing shows that the tag was removed, so it could go unnoticed.
- Testing on one device would not have found it.

### Change made

- **Cause:** the editor sent its whole list of tags on every save, even when that
  list was out of date.
- **Fix:** it now sends only the tags that were added or removed in that editor.
  After saving, it shows tags added on other devices too.
- **Also fixed:** saving used to remove old tags before adding new ones, so an
  error halfway could leave a note with tags missing. It now adds first.
- **Tested** with a simulation on a temporary local database: the old way of saving
  lost the tag, and the new way keeps it. Not yet tested with two real devices.
- **Still the case:** for a note's title, text and collection, the last save wins.

## PR #4: Add a search field

**Command:** `/code-refactoring:refactor-clean`, the same third-party command as
for PR #1 and PR #2.
**Run on:** the diff of PR #4 (`master...search-field`), before merging.

### Finding

On phones, the search box stayed at the top of the page when a note was open,
even though opening a note hides the list of notes. Typing in it filtered a list
that could not be seen, so the search looked broken.

Where: `app/notes/notes-app.tsx`, line 156, in commit `72d2712`.

### My notes

- **Always consider the phone UI.** I tested the search on a computer screen,
  where it worked. The problem only shows on a small screen, so every new feature
  should also be checked at phone size.
- **Test new features extensively.** When a new feature such as the search field
  is added, I should test it thoroughly before merging, including how it works
  together with the existing features: collections, tags, the tag filter,
  creating and renaming collections, and phone screens. The review found that a
  collection created during a search disappeared, which my own test missed.

### Change made

- **Phone screens:** the search box now hides together with the list of notes
  while a note is open on a small screen.
- **Also fixed from the same review:**
  - A collection created or being renamed during a search now stays visible
    instead of disappearing.
  - While searching, a short line explains that groups can be opened and closed
    again once the search is cleared.
  - The search text is prepared once per keystroke instead of once per note.
- **Not fixed:** the "No notes match your search" message can appear when it is
  the tag filter, not the search, that hides the notes. There are still no
  automated tests.

## Collection sharing: a security issue found while planning

**Found by:** Claude, while planning the feature, before any code was written.
It was not found by a review command.

### The issue

The quickest way to let signed-out visitors open a shared collection is a
database rule (a row level security policy) such as "anyone can read
collections that have a sharing token". It looks safe, because the token is a
long random code. But the rule applies to the whole table, not to one link. A
visitor with no link at all could ask Supabase for every collection that has a
token, and get each one's name and token back. With those tokens they could
open every shared collection, from every user.

I checked this on a temporary local database. With that rule in place, a
signed-out visitor with no link asked for all collections and got back two
users' shared collections, with their tokens.

### Why it matters

- **Private notes would be exposed to strangers.** Sharing a link is meant to
  show one collection to the people who were sent it. This rule would have shown
  every shared collection to anyone who knew how to ask.
- **It would be easy to miss.** The app itself would work correctly: opening a
  link would show the right notes. Nothing on screen shows the leak. It only
  appears when someone talks to the database directly, which the publishable key
  in the browser allows anyone to do.
- **The random token would protect nothing.** A long token is only safe if
  nobody can list the tokens.

### What was done instead

- Signed-out visitors still get no rule on any table.
- They can only call one database function, `get_shared_collection(token)`. It
  needs the exact token and returns just that collection's name and its notes'
  titles, text and dates: no user ids, tags or other tokens.
- Tokens are 43 random characters, and the database refuses short ones.
- The owner can turn a link off with **Stop sharing**.
- The shared page asks search engines not to list it, and doesn't pass its
  address on to other sites.
- **Tested** on a temporary local database with 24 checks. Among them: a wrong
  or turned-off link returns nothing, signed-out visitors can't list
  collections or read notes, and the function returns no ids or tags.

### My notes

- When something is made public, check what *else* becomes public with it, not
  only that the intended page works.

