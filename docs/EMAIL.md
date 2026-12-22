# Email sign-up and custom SMTP

The app supports email OTP/magic links and email/password authentication. The
password flow is the recommended test account method because it does not depend
on the project email sender.

## Authentication settings

In **Supabase Dashboard → Authentication → Providers → Email**:

1. Enable Email.
2. For disposable test environments, temporarily turn **Confirm email** off.
3. Create test accounts with email/password; the new-user trigger creates a profile.
4. Turn **Confirm email** back on before production.
5. Set **Site URL** to `https://joeltalemwa2-hash.github.io/tchat/`.
6. Add `http://localhost:5173/*` and the deployed Pages URL to Redirect URLs.
7. Configure the email template with `{{ .Token }}` for 6-digit OTP codes.

## Brevo SMTP

In **Project Settings → Auth → SMTP Settings**, enable Custom SMTP and enter:

- Host: `smtp-relay.brevo.com`
- Port: `587` (STARTTLS) or `465` (TLS; use only if Supabase documents support)
- Username: the Brevo SMTP login
- Password: a Brevo SMTP key
- Sender email: a verified Brevo sender address
- Sender name: `Tchat`

Then raise appropriate limits in **Authentication → Rate Limits**. A paid or
transactional SMTP tier may be required for higher volume.

## Resend SMTP

In **Project Settings → Auth → SMTP Settings**:

- Host: `smtp.resend.com`
- Port: `465` or `587`
- Username: `resend`
- Password: a Resend API key
- Sender email: an address on a verified Resend domain
- Sender name: `Tchat`

DNS verification (SPF/DKIM) and provider quotas are separate from Supabase
Auth quotas. Never put SMTP credentials in the app or GitHub variables.

## Dashboard permissions

If the Management API token does not include `project_admin_write`, stop and
configure these settings manually in the Supabase dashboard. The app cannot
safely replace an insufficiently privileged token.
