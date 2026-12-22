# Tchat security verification

## Database state

Verified against the linked Supabase project on 2026-12-21 after applying
`20261221070000_fix_profile_grants_and_creation.sql`.

| Public table | RLS enabled | Policies |
| --- | --- | ---: |
| `blocks` | Yes | 3 |
| `conversations` | Yes | 1 |
| `messages` | Yes | 3 |
| `profiles` | Yes | 3 |

No public table was found without RLS or without a policy. The project currently
uses `conversations` for direct chats; there is no `chats` or `chat_members`
table. `authenticated` has schema usage and CRUD table grants; `anon` has schema
usage but no table privileges. RLS remains the row-level boundary.

The profile policies let authenticated users discover profiles, create their
own row, and update only their own row (`id = auth.uid()`). Conversation and
message policies scope reads and writes to members. The auth-user trigger
`handle_new_user` is `SECURITY DEFINER` with an empty `search_path`, and inserts
the default profile idempotently. Existing users without profiles are
backfilled.

Membership helpers are `SECURITY DEFINER` with an empty `search_path`.
`PUBLIC` and `anon` execution is revoked from public-schema functions; required
authenticated functions remain executable. Trigger-only functions do not
expose ordinary RPCs.

## Live-session tests

`npm run test:rls` creates three isolated temporary Auth users using the
server-side Auth Admin API, signs each in using the anon key, exercises access
through their authenticated sessions, and deletes only those users afterward.
The service-role key is required only in the local test process for account
setup/cleanup; never place it in browser configuration, repository settings,
or source control.

Verified on 2026-12-21:

- Anon-key requests are denied for `profiles`, `blocks`, `conversations`, and
  `messages`.
- A newly created Auth user receives a readable profile.
- A user can update their own profile but cannot update another user's profile.
- A conversation member can read its message; a non-member cannot read that
  conversation or message.
- All temporary users and their dependent test data were deleted.
- The database has one existing Auth user and one profile row, with no missing
  profiles.

The automated checks are repeatable with `npm run test:rls` after setting
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` in the local process environment. Set
`TCHAT_LIVE_URL` to additionally inject a short-lived test session into a
headless browser and verify the live app reaches profile onboarding without
browser errors.

The existing helper is named `start_direct_conversation`; the requested
`create_direct_chat` and `mark_read` functions do not exist in this schema.

## Stage 0 auth hardening

- Email/password sign-in and sign-up use Supabase Auth; browser code receives
  only the public anon key.
- OTP and password reset requests map HTTP 429 and
  `over_email_send_rate_limit` responses to localized retry guidance.
- OTP resend is disabled for 60 seconds and all Auth submit handlers ignore
  duplicate submits while a request is pending.
- Email confirmation is controlled in Supabase Auth settings. Test environments
  may temporarily disable it; production must enable it.
- Password reset uses Supabase's recovery flow and redirect allowlist.
