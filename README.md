# Tchat

Tchat is a responsive, static-hosted messaging app built with React, TypeScript, Vite, and Supabase. It uses a custom speech-bubble identity and a soft green/teal palette. Supabase credentials are configured at build time; all user data access is protected by database Row Level Security.

## Deployment status

**Live URL: not deployed yet.** The expected URL after provisioning and a successful GitHub Pages Actions run is `https://joeltalemwa2-hash.github.io/tchat/`. This URL must not be considered live until the deployment workflow completes successfully.

## Screenshots

The interface includes a responsive email sign-in screen, profile setup, chat list, and direct-message workspace. Screenshots can be captured locally with `npm run dev`; no live-account screenshots are checked in.

## Requirements

- Node.js 22 or newer and npm
- A Supabase project

## Local setup

1. Install packages:

   ```sh
   npm ci
   ```

2. Create ignored `.env.local` from `.env.example` and set your Supabase project URL and public anon key:

   ```dotenv
   VITE_BASE_PATH=/
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   ```

   The anon key is public client configuration. Never put a Supabase service-role key in the client or repository.

   Keep the Supabase access token and database password out of `.env.local` and all `VITE_` variables. Store CLI-only credentials in the ignored `.secrets.local` file.

3. Apply the database schema to your Supabase project:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

4. In Supabase Auth settings, enable email sign-in, set the site URL to your local app URL, and allow the deployed Pages URL. Configure the email template to include `{{ .Token }}` so users can enter the 6-digit code; the email also includes Supabase's magic-link action.

5. Start the development server:

   ```sh
   npm run dev
   ```

Without Supabase credentials, Tchat displays setup guidance instead of a pretend sign-in or sample conversation.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Check strict TypeScript project references |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest and React Testing Library |
| `npm run test:e2e` | Run Playwright browser smoke tests |
| `npm run build` | Typecheck and build static assets |
| `npm run preview` | Preview the production build |

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_BASE_PATH` | For project Pages URLs | Vite base path; use `/` locally and `/<repository>/` for a project site. |
| `VITE_SUPABASE_URL` | Yes for authentication/data | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Yes for authentication/data | Supabase public anon/publishable key. RLS is the security boundary. |

## GitHub Pages deployment

1. Add `VITE_SUPABASE_URL` as an Actions variable and `VITE_SUPABASE_ANON_KEY` as an Actions secret.
2. Push to the `main` branch or run **Deploy Tchat to GitHub Pages** manually.
3. In repository **Settings → Pages**, select **GitHub Actions** as the build and deployment source if it is not already enabled.
4. Add the final `https://<user>.github.io/<repository>/` URL to the Supabase Auth allowed redirect URLs and site URL.

The workflow builds with the repository-specific Vite base path. `HashRouter` keeps client navigation compatible with static hosting. The service worker caches the app shell for offline startup; Supabase authentication and live data still require a network connection.

## Feature matrix

| Area | Status | Notes |
| --- | --- | --- |
| Responsive Tchat branding and light/dark theme | Done | Includes system-following default and manual theme toggle. |
| English and French UI | Done | Language selection is persisted locally. |
| Email OTP and magic-link authentication | Done | Requires Supabase Auth and email template configuration. |
| Email/password sign-up, sign-in, and reset | Done | Works with confirmation disabled for tests; production should keep confirmation enabled. |
| Email rate-limit cooldown and resend countdown | Done | Maps 429 and `over_email_send_rate_limit` to localized retry guidance. |
| Profile onboarding | Done | Unique username, display name, and About text. |
| Profile avatar upload, crop, and compression | Not done | No upload controls are shown. |
| Secure direct conversations | Done | Username lookup/open through a database RPC, RLS-protected text messages. |
| Realtime text messages | Done | Supabase Realtime; optimistic send and error recovery. |
| Chat search | Partial | Filters the loaded conversation list by contact name/username. |
| Private conversation attachment bucket and policies | Partial | Defined in migrations; not yet applied remotely; attachment UI is not implemented. |
| Contact requests, blocking controls, Google OAuth | Not done | Block policy is present; these client flows are not exposed. |
| Read receipts, presence, typing, unread counts, pins, mute | Not done | No misleading controls are displayed. |
| Media, voice notes, message actions, search, disappearing messages | Not done | Requires upload policies and additional verified flows. |
| Installable PWA and offline shell | Partial | Manifest and shell caching are included; dynamic chat data requires connectivity. |
| GitHub Pages static deployment | Partial | Automated workflow included; provisioning and live deployment are still pending. |
| English/French/Spanish interface | Partial | Core resources and language switcher are implemented; remaining live feature strings require translation. |

## Security notes

- Apply all migrations in `supabase/migrations/` before using the app.
- The client uses only the public anon key; RLS policies govern profiles, conversations, and messages.
- This initial version does **not** provide end-to-end encryption. The composer explicitly discloses this.
- Account deletion, privileged media processing, and Edge Functions are intentionally not exposed until their server-side controls are implemented.

See [docs/PLAN.md](docs/PLAN.md) for the architecture and phases, and [docs/DECISIONS.md](docs/DECISIONS.md) for product/security scope decisions.
See [docs/OPERATIONS.md](docs/OPERATIONS.md) for upgrade, migration, key-rotation, and deployment procedures.

## Manual smoke test after provisioning

1. Sign up with one email in a normal browser and a second email in a private/incognito browser. Complete each email OTP/magic-link flow and choose a unique username.
2. In the first account, start a chat by the second account's username. Send a text message; confirm it appears in the second account's open chat in real time. Reply from the second account.
3. Reload each browser and confirm the conversation and messages persist. Sign out and sign back in to verify session handling.
4. Confirm profile and conversation queries work only after authentication. Check that unauthenticated reads of conversations/messages return no private rows.

This release does not implement delivery/read ticks, replies-to-message, reactions, editing, delete-for-everyone, or image uploads; those tests must wait for their respective phases.
