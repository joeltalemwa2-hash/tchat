# Tchat operations

## Provisioning status

The application and local Supabase migrations are in this repository. A Supabase project has not been linked or provisioned from this workspace, and GitHub Pages has not been deployed. Do not treat the planned Pages URL as live until the GitHub Actions deployment succeeds.

The Supabase access token and database password previously pasted in chat must be revoked/rotated before use. Store replacement values only in an ignored local `.secrets.local` file; never paste them into chat, commit them, or place them in `VITE_` variables. The Supabase anon/publishable key and project URL are public client configuration, but should still be written only to ignored `.env.local` and the appropriate repository Actions settings.

## Add a phase

1. Implement only the requested phase; keep unfinished controls hidden.
2. Never edit a migration that may already have been applied. Add a new, timestamped SQL file under `supabase/migrations/`.
3. Review each new table, function, trigger, bucket, and policy. Enable RLS on every application table and use membership-checked policies for private chat data and Storage.
4. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build`.
5. After credentials and the project link are configured, apply the new migration with `npx supabase db push`, then regenerate `src/types/db.ts` with `npx supabase gen types typescript --linked > src/types/db.ts`.
6. Review the generated diff, rerun checks, update the README feature matrix and plan, then commit with a Conventional Commit.
7. Deploy by pushing the reviewed commit to `main`. Verify the Actions run and the live Pages assets.

## Local configuration and migration commands

Keep CLI-only values in `.secrets.local`, which is ignored by Git. For example, store `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` there after rotating them. Read those values into the current shell without echoing them; do not put the database password in `VITE_*` variables.

```powershell
npx supabase init
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase gen types typescript --linked | Set-Content -Encoding utf8 src/types/db.ts
```

The migrations are forward-only. `db push` applies unapplied migrations; it does not safely undo an applied migration. For corrections, add a new compensating migration. Before any destructive recovery or database restore, take a backup and obtain explicit approval.

After applying migrations, verify the anon boundary with the public project URL and anon key only. An unauthenticated PostgREST request to `rest/v1/conversations` and `rest/v1/messages` must return no private rows (an empty result or permission denial is expected). Then create two disposable test accounts and verify that account B cannot read account A's conversation or message IDs while A can read them. Do not use a service-role key for this check. Remove disposable test accounts after verification using the Supabase dashboard.

## Key rotation

- **Supabase CLI access token:** revoke the exposed token in Supabase account access-token settings, create a replacement, and update the local ignored `.secrets.local`. Re-authenticate the CLI without placing the token in shell history or logs.
- **Database password:** rotate it in Supabase project database settings and update the local ignored `.secrets.local` if direct database tooling needs it. Never use it as an app key.
- **Anon/publishable key:** rotate it in Supabase API settings if needed; update `.env.local` and the GitHub Actions secret `VITE_SUPABASE_ANON_KEY`, then redeploy. Anon keys are public identifiers, not authorization; RLS remains mandatory.
- **GitHub credential:** use `gh auth login --web` locally. Never paste a personal access token into chat or a command that echoes its value.

## GitHub Pages deployment

The repository workflow uses HashRouter and builds with `VITE_BASE_PATH=/<repository>/`. Configure repository Actions with `VITE_SUPABASE_URL` as a variable and `VITE_SUPABASE_ANON_KEY` as a secret. The anon key is public at runtime, but keeping it in the Actions secret store avoids accidental disclosure in workflow configuration.

Enable **Settings → Pages → Build and deployment → GitHub Actions** if the workflow cannot enable Pages itself. Push changes to `main`; GitHub Actions runs checks, builds the static site, and deploys it. A rollback is a reviewed forward fix or a revert commit followed by a fresh deployment; never force-push shared history.

## Future integrations and required settings

- **Google OAuth:** configure the OAuth application and callback URLs with Google and Supabase before enabling the provider.
- **Custom SMTP:** configure a verified sender/domain and provider credentials in Supabase. Until then, Supabase's default email sender has low-volume/rate limits and is not suitable for production traffic.
- **Push notifications (planned Phase 5):** provide and securely store VAPID public/private keys; the private key must remain server-side.
- **Voice/video calls (planned Phase 4):** provide a TURN service and credentials; TURN credentials must not be embedded as permanent client secrets.
- **Live features:** confirm the public Pages URL and Supabase Auth redirect allowlist after first deployment. Configure production retention, monitoring, backups, and support contact before broader launch.
- **Free-tier availability:** Supabase Free projects may pause after inactivity and have service/resource limits. Check current plan limits in the Supabase dashboard; use a paid plan only after explicit budget approval.
