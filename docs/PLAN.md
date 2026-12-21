# Tchat implementation plan

## Architecture

- Static single-page app built with React 18, strict TypeScript, Vite, Tailwind CSS, and HashRouter. The Vite base path is configurable for GitHub Pages.
- Supabase is the only application backend: Auth, Postgres, Realtime, and Storage. Browser configuration uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; authorization is enforced by database RLS policies.
- TanStack Query owns server state and cache invalidation; Zustand is reserved for ephemeral UI state. Zod validates user-controlled data and environment configuration.
- Vitest and React Testing Library cover focused component and domain behavior. Playwright smoke tests exercise the built app.
- i18next is initialized with English and French resources. Theme preference supports system, light, and dark.

## Folder structure

```text
docs/                 Architecture decisions and phased plan
public/               Original Tchat logo, manifest, and offline shell assets
src/
  app/                Router, providers, error boundary
  components/         Shared accessible interface components
  features/
    auth/             Supabase magic-link/OTP and session UI
    chats/            Chat list, message timeline, composer
    profile/          Profile editing and account preferences
  lib/                Supabase client, configuration, localization, theme
  stores/             Ephemeral Zustand state
  styles/             Tailwind entry and global styles
  test/               Vitest setup and test utilities
supabase/
  migrations/         Schema, RLS policies, and realtime publication setup
  functions/          Future privileged/metadata operations
e2e/                  Playwright smoke tests
```

## Data model

The target model is:

- `profiles`: one row per `auth.users` account; display name, case-insensitive unique username, avatar path, about text, and presence privacy.
- `chat_requests`: directed contact/chat requests, unique per sender/recipient pair.
- `conversations`: direct conversations with two distinct members and activity timestamps.
- `conversation_members`: membership, unread/read cursor, mute/pin preferences, and per-member deletion state.
- `messages`: conversation, sender, body, timestamps, delivery/read state, edit/delete state, and optional attachment metadata.
- `message_reactions`, `message_stars`, and `blocks`: per-user message reactions/stars and directional block relationships.
- `storage.objects`: private avatars and message attachments, protected by owner/conversation membership policies.

The migrations implement `profiles`, `blocks`, `conversations`, and text `messages`, with RLS, membership helpers, a membership-checked conversation RPC, and a private conversation attachment bucket. Contact requests, member preferences, and message actions remain future work and are not exposed in the client. Every client-visible table and storage bucket must have least-privilege RLS policies. Realtime subscriptions use conversation-filtered message events and Supabase RLS.

## Phased checklist

### Phase 1 — Foundation and authentication
- [x] Project tooling, strict TypeScript, responsive design tokens, original brand assets.
- [x] Hash-based routing, app providers, error boundary, localization, and theme preference.
- [x] Supabase email link/6-digit OTP authentication, session persistence, profile onboarding, and logout.
- [x] Profile schema and RLS migration; document deployment and configuration.
- [x] Run typecheck, lint, unit tests, and production build.

### Phase 2 — Secure 1:1 messaging foundation
- [x] Profiles, blocks, direct conversations, text messages, and RLS schema.
- [x] Username lookup/open, conversation list, direct text messaging, realtime updates, optimistic send and failure feedback.
- [x] Focused tests and repeat typecheck, lint, tests, and build.
- [x] Add membership helper, blocked-user send restriction, and private conversation attachment bucket policies.
- [ ] Provision Supabase, apply and verify migrations, regenerate database types, and verify isolation with anon credentials.
- [ ] Add contact requests, retry controls, unread state, and attachment UI.

### Phase 3 — Messaging experience
- [ ] Message delivery/read state, reply/edit/delete/reaction/star/pin, search, pagination, drafts, typing, and presence.
- [ ] Attachment uploads, previews, voice notes, link previews, and disappearing/view-once media.
- [ ] Tests for the new behaviors and repeat validation suite.

### Phase 4 — Voice/video calls
- [ ] Add call signaling and user consent flows.
- [ ] Configure a TURN provider and securely managed, short-lived TURN credentials.

### Phase 5 — Push notifications
- [ ] Add explicit notification opt-in, subscription management, and delivery preferences.
- [ ] Configure VAPID keys and server-side push delivery; keep private keys out of the browser.

### Phase 6 — Production hardening
- [ ] Add verified SMTP, Google OAuth if needed, monitoring, retention, backups, and support workflows.
- [ ] Perform a full WCAG AA audit and review operational/security runbooks.

### Release and deployment (cross-phase)
- [x] Installable manifest, service worker, cached offline app shell/static assets, and GitHub Pages workflow.
- [x] Playwright smoke coverage, setup/deployment documentation, and feature matrix; local validation passes.
- [ ] Provision services, push and verify migrations, configure Actions, deploy, and verify the live app.

## Provisioning dependencies and later-phase inputs

- Phase 1/2 code and local checks are ready; live service provisioning is still blocked on rotated credentials and an authenticated GitHub CLI session.
- Before Phase 3, confirm which message actions and media types to prioritize and whether attachment retention should be permanent or time-limited.
- Phase 4 voice/video calls require a TURN provider and credentials.
- Phase 5 web push requires VAPID keys and notification opt-in/privacy decisions.
- Google OAuth requires Google application credentials; production email requires a verified SMTP provider/domain.

## Scope and implementation notes

The full product brief is broader than a single implementation pass. Phases 1 and 2 provide the deployable, secure foundation and core text conversation workflow. Later-phase features are tracked explicitly rather than represented by nonfunctional controls or fabricated production data. Any feature not backed by a working flow is omitted from the interface.
