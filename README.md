# Flourish Olushola’s portfolio

## Owner editing and publication

Run `npm install` and `npm run dev`. Use the tools icon at the top right of Home to request a six-digit code. Signing in opens Dev Mode. Draft edits autosave to Supabase, **Save Draft** saves immediately, **Preview** opens the draft, and **Publish** asks for confirmation before creating a public version. **Log out** saves pending edits and revokes editor access for that session.

Public routes read the latest Supabase version when configured and fall back to the bundled site if the read fails. An old browser draft can be loaded explicitly with **Restore browser draft** after owner sign-in. Previous local snapshots do not override the shared public version when Supabase is configured.

## Media Library

Open **Media** in the Dev Mode inspector or choose **Choose from Media Library** in an image or background control. Select or drop JPG, PNG, GIF, or WebP files up to 10 MB each. Search by name or alt text, then assign an asset to an image, a selected layout background, or the page background. The library alt text is copied into an image when assigned and can then be edited on that image. CSS backgrounds are decorative.

The site document stores asset IDs. Existing image URLs and embedded images continue to render. Uploading, renaming, and deleting library assets are Storage operations. Assigning an asset or changing its per-image alt text is a draft edit with undo and redo. An asset remains protected while it appears in the current editor history, a saved draft, or any retained published version. Published assets from previous versions remain public so those versions can still render.

Apply the media migration with `supabase db push`, then deploy the public image reader with `supabase functions deploy published-media --no-verify-jwt`. The Edge Function uses Supabase's provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`. It reads Storage as the anonymous role, so only published assets pass the Storage policy. Keep the `portfolio-media` bucket private and the project Storage size limit at least 10 MB. Do not remove objects directly from the Storage dashboard when they may be referenced. For slow connections, retry interrupted uploads from the library. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control) · [Storage size limits](https://supabase.com/docs/guides/storage/uploads/file-limits)

## Manual Supabase setup

1. Use a dedicated project for this site because the Auth email hook applies project-wide. Install the Supabase CLI, run `supabase link --project-ref YOUR_PROJECT_REF`, review the migrations, and run `supabase db push`. For database tests, start Docker, run `supabase start`, apply the migrations, and run `supabase test db`. [Supabase local development](https://supabase.com/docs/guides/local-development)
2. Pre-provision one confirmed email user with **no password** through the trusted Supabase Auth Admin API using `createUser({ email, email_confirm: true })`. Record the user UUID. As a database administrator, run `update public.website_drafts set owner_id = 'OWNER_UUID' where site_key = 'portfolio';` with that UUID. Disable public signup, anonymous sign-in, and unused Auth providers in the hosted dashboard. Keep email authentication and email confirmation enabled. [Supabase Admin Create User](https://supabase.com/docs/reference/javascript/auth-admin-createuser)
3. Configure the hosted Auth email OTP length to six digits, expiry to 300 seconds, and resend interval to 60 seconds. Keep Supabase’s built-in limits enabled, including verification and token limits, and set its email limit to 10 per hour. In Authentication → Hooks enable the **Send Email** hook and point it to Postgres function `public.block_auth_email`. Its PostgreSQL URI is `pg-functions://postgres/public/block_auth_email`. Test that direct public `/otp`, `/magiclink`, and `/recover` requests cannot send email before exposing the new sign-in UI. The checked-in config applies to local Supabase. Hosted settings must be applied explicitly. [Supabase Auth hooks](https://supabase.com/docs/guides/auth/auth-hooks) · [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
4. Verify a sender domain in Resend and create a sending key. Set the Edge Function secrets from a file outside the repository via `supabase secrets set --env-file PATH_TO_SECRETS`. Required values are `OWNER_EMAIL`, `OWNER_USER_ID`, `OWNER_OTP_SECRET` (generate a random value with `openssl rand -hex 32`), `OWNER_APP_ORIGINS` (comma-separated exact HTTPS origins, or explicit local frontend origins), `OWNER_OTP_FROM` (verified sender), and `RESEND_API_KEY`. The function uses Supabase-provided `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_ANON_KEY`. Keep those legacy API keys available to this function. Deploy with `supabase functions deploy owner-auth --no-verify-jwt`, since callers have no session while requesting a code. [Resend sending API](https://resend.com/docs/api-reference/emails/send-email) · [Supabase function authorization headers](https://supabase.com/docs/guides/functions/auth-headers)
5. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the project API URL and its `sb_publishable_` key. Restart Vite or rebuild. Only these public values go into frontend configuration. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

## Security boundaries

- The Edge Function verifies Turnstile and claims the token once before reserving a send. Postgres reserves sends under one transaction lock. The 60-second cooldown is shared across the owner inbox. The other limits are three accepted requests per IP per rolling five minutes and ten total per rolling hour. Failed downstream deliveries still spend their reservation. Each OTP challenge expires after five minutes, permits at most five guesses, and is consumed before token exchange.
- The IP check requires the managed ingress to overwrite `CF-Connecting-IP`. Confirm that a forged incoming value is replaced on the deployed endpoint. Requests with no valid trusted address fail closed. Someone who completes Turnstile can still request email subject to the existing limits. [Supabase Edge log fields](https://supabase.com/docs/guides/observability/log-field-reference)
- Public Auth endpoints must be blocked from sending email by the hook. Even if another Auth flow produces a session, draft access and publishing require a session ID admitted by this Edge Function. RLS denies draft reads to other sessions and grants public read access only to published versions. Save and publish RPCs repeat the owner check and use draft revisions to catch concurrent edits. [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- The owner address and verification codes are absent from frontend configuration and Edge responses. Supabase’s authenticated account data may include the owner’s own email. The browser stores authenticated session tokens to support restoration, so serve the site over HTTPS and protect the origin against script injection. The mail provider necessarily sees the message it delivers.

Run `npm test`, `npm run lint`, and `npm run build` for the application.

## Cloudflare Turnstile setup

1. In Cloudflare, create a **Managed** Turnstile widget. Add the exact frontend hostnames that can open the owner sign-in modal. Use a separate widget and Supabase project for staging. The widget sends the action `owner_otp`; the Edge Function checks that action and compares the Siteverify hostname with the hostname of the exact request origin listed in `OWNER_APP_ORIGINS`. Add an origin for each intended frontend, including its scheme and any port. [Cloudflare widget setup](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/)
2. Set `VITE_TURNSTILE_SITE_KEY` to the public site key in frontend build configuration. If the frontend has a Content Security Policy, allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`. Put `TURNSTILE_SECRET_KEY` only in Supabase Edge Function secrets, using the existing secrets-file procedure. [Cloudflare CSP guidance](https://developers.cloudflare.com/turnstile/reference/content-security-policy/)
3. Apply `20261204000600_owner_turnstile_replay.sql` with `supabase db push`. Deploy `owner-auth` with `supabase functions deploy owner-auth --no-verify-jwt` and deploy the rebuilt frontend together. New code requests fail closed if the secret, Siteverify, or the database claim is unavailable. The SQL claim stores only a SHA-256 digest and expires old entries as new tokens are claimed. It protects against overlapping Siteverify successes. [Cloudflare site verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
4. In staging, verify a real code request and sign-in on each allowed hostname. Check that failed or expired challenges can be retried, replayed tokens cannot reserve a send, and a failed Siteverify request leaves the email quota untouched. Run `supabase test db` to check the claim permissions and replay protection.

### Administrator recovery after quota exhaustion

Use the Supabase Dashboard with a project administrator account protected by MFA. Keep an existing verified Dev Mode session open if one is available. Review Edge Function and Resend delivery activity without copying verification codes or tokens. Inspect the active global window in the SQL Editor:

```sql
select count(*) as reservations_last_hour,
       min(requested_at) + interval '1 hour' as oldest_reservation_expires,
       max(requested_at) + interval '60 seconds' as cooldown_ends
from portfolio_private.otp_requests
where requested_at > now() - interval '1 hour';
```

Allow the quota to expire naturally. If abuse is ongoing, temporarily pause the request endpoint by removing the allowed frontend origins from `OWNER_APP_ORIGINS` using an empty or non-site value, then verify the public endpoint rejects sends. Keep it paused for a full hour after the last reservation to drain the global, per-IP and cooldown windows. Restore the exact authorised origins and request a new code through Turnstile. If a widget key was compromised, replace the Cloudflare widget and redeploy both configurations before resuming. Keep the email hook, session authorisation and replay protection enabled throughout. Preserve the counters as incident evidence.

## Website document validation and recovery

Apply `20261204000500_validate_website_documents.sql` with `supabase db push` after reviewing it in staging. Run `supabase test db` against the local Supabase stack. This migration needs no new environment variables, Edge Function deployment, or frontend configuration.

## Skills Sections

Apply `20261206000100_validate_skills_sections.sql` with `supabase db push` before deploying the frontend that adds Skills Sections. In Dev Mode, add **Skills Section** from Elements, then use the inspector to manage the layout, appearance, categories, and skills. Associate skills with portfolio pages to link to those projects. Once the migration and frontend are deployed, **Save** and **Publish** update Skills Sections through the existing Supabase workflow.

Draft saves and publication inserts validate schema-version-1 documents in PostgreSQL. The existing media reference triggers check asset availability under the same lock used for deletion. A validation or media failure rolls back the entire write, including any draft revision change. The migration leaves existing draft and published rows intact. A historical document that fails validation stays in history and cannot be restored or published again.

## Highlighted Projects

The homepage now includes a **Highlighted Projects** block with four seeded cards. In Dev Mode, select the block and edit each project's technical title, name, comma-separated tags, overview, and “What I built” copy. Choose **Add photo from Media Library**, switch to the Media inspector, upload or select an image, and choose **Add to selected project gallery**. Reorder photos, edit alt text or captions, and remove photos from the project inspector. Photos and copy remain in the private draft until **Publish** is confirmed.

Apply `20261213000100_validate_highlighted_projects.sql` with `supabase db push` before using the new block on an existing Supabase installation. It adds the validator and seeds the section into the existing draft only; it does not change the currently published site until you publish the draft.

To recover a draft, use an authenticated Supabase client from a session approved by the owner OTP flow. Read `revision` from `website_drafts` for `site_key = 'portfolio'`. This query can return the revision even if the draft document cannot be rendered. Choose a known-good `version` from `website_versions` for the same site, then call:

```js
const { data: newRevision, error } = await client.rpc('restore_website_draft', {
    p_version: publishedVersion,
    p_revision: currentDraftRevision,
});
```

Pause editing or close other editor tabs before recovery. The RPC replaces the entire draft, so review any unsaved edits first. On a revision conflict (`40001`), re-read the draft revision and confirm the replacement before retrying. An invalid document or unknown version returns `22023`. An unavailable referenced asset returns `23503`. After a successful restore, reload Dev Mode and preview the recovered draft. Use the existing Publish action if you want to make it public. Restoring advances the draft revision once and leaves every published version intact.

## React and Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
