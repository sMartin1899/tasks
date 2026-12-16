# Database rules (Supabase)

## Security
- Enable RLS on every new table, in the same migration that creates it.
- Write separate policies for select, insert, update and delete, per role.
- Views must use `security_invoker = true`.
- Never put the secret/service_role key in client code or commit it.
  Keep it in `.env`, and keep `.env` in `.gitignore`.

## Schema changes
- Make all changes through files in `supabase/migrations/`.
- Never edit a migration that has already been applied. Add a new one.
- Ask me before any DROP, TRUNCATE, database reset or bulk DELETE.
- Never run anything against production without my explicit approval.

## Conventions
- snake_case names, plural table names.
- Every table has `id`, `created_at` and `updated_at`.
- Index foreign keys and columns used in RLS policies.

## Code structure
- All database reads and writes go through functions in `app/lib/db.ts`.
  Never call supabase-js from pages or components, except in sign-in code
  (login, sign-up, password, logout and checking who is signed in).

## Working style
- Check `supabase --help` or the docs before using a CLI command.
- Handle `error` on every supabase-js call.
- After a change, test access as a logged-out user and as a different user.
- Use fake data only in development.
- Never run supabase db push or supabase db reset --linked. I run those myself after merging.
