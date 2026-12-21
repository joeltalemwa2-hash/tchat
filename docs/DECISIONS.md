# Tchat decisions

- **Static hosting:** use Vite with a configurable `VITE_BASE_PATH` and HashRouter so deep links work on GitHub Pages without a server fallback.
- **Backend:** use Supabase Auth, Postgres, Realtime, and Storage; client-side checks are UX only, with access control enforced in RLS.
- **Authentication:** support email OTP and magic-link verification; Google OAuth is omitted until a Supabase project and OAuth provider are configured.
- **Account removal:** do not offer a fake delete-account button. Secure account deletion requires a privileged Supabase Edge Function; add it before exposing this action.
- **No fabricated production content:** initial chat views query Supabase and show honest empty/loading/error states.
- **Scope:** focus initial delivery on onboarding and functional 1:1 text messaging. Media, voice recording, disappearing messages, and advanced message actions remain later phases.
- **Repository state:** workspace is now a Git repository with Conventional Commits; a GitHub remote/repository has not been configured.
- **Credential handling:** do not reuse access tokens or passwords pasted into chat. Rotate them and store replacements only in ignored local files; never log or commit their values.
- **Migrations:** use additive timestamped migrations for future changes, even when the initial migration is believed unapplied.
