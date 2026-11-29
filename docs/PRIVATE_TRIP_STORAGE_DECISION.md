# Private trip storage decision — 29 November 2026

## Current guest release

Tripin saves a guest's itinerary and edits in that browser's local storage. A guest does not get cloud backup, cross-device sync, account recovery, or shared trips. The UI must say this plainly and must not suggest that a Tripin account protects a guest trip. An export/import feature would require its own review.

The legacy Supabase tables `public.itineraries`, `public.itinerary_items`, `public.saved_places`, and `public.app_settings` remain inaccessible to `anon` and `authenticated`: grants revoked, RLS enabled, no policies. They are retained for inspection and must not become a guest-write workaround. Read-only SQL on 29 November 2026 confirmed all four tables have `anon SELECT/INSERT=false`, `authenticated SELECT=false`, and zero policies. Prior negative REST probes returned 401. The canonical public place catalog is a separate read-only surface.

## Prerequisite for future cloud saving

Cloud saving is a distinct feature requiring an explicit account and recovery journey. Use Supabase Auth identity as the owner; do not derive ownership from a client-supplied email, device ID, or mutable user metadata. Each itinerary needs a server/database-owned `owner_id` tied to `auth.users.id`; child rows must inherit authorization through their itinerary. Policies for `authenticated` must check `(select auth.uid()) = owner_id` on SELECT, INSERT, UPDATE and DELETE, with both `USING` and `WITH CHECK` for UPDATE. Table grants and RLS are separate gates. Never expose a service-role key in the browser.

The account recovery path should be the Auth provider's verified recovery flow. Importing a guest's local trip into an account must be a deliberate user action after sign-in, with conflict handling and a successful server save before displaying “tersimpan di akun”. Do not silently copy another browser's data. The browser copy remains visible if import fails. Define retention/deletion, export, consent, and support ownership before release.

## Release checks before enabling cloud write

1. Migrate into owner-scoped tables or redesign the legacy tables with a reviewed migration; keep their deny-all posture until the replacement is ready.
2. Verify table grants, RLS policies and `auth.uid()` owner predicates as two different authenticated users and as `anon`; test both direct REST and the app.
3. Verify child rows cannot be read, inserted, moved to a different owner, or deleted through another user's itinerary. Revoke sessions appropriately on account recovery/sign-out.
4. Test guest import, duplicates, storage failure, quota, sign-out, expired session, and account deletion. A failed server write must not show a saved-cloud state.
5. Obtain a human security/product review of the migration, auth UX, and any other prototype clients before rollout.

Current decision: keep the guest release local-only. No Supabase schema or policy was changed for this decision. Reference: [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).
