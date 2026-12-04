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

- The Edge Function reserves sends in Postgres under one transaction lock. The 60-second cooldown is shared across the owner inbox. The other limits are three accepted requests per IP per rolling five minutes and ten total per rolling hour. Failed downstream deliveries still spend their reservation. Each challenge expires after five minutes, permits at most five guesses, and is consumed before token exchange.
- The IP check requires the managed ingress to overwrite `CF-Connecting-IP`. Confirm that a forged incoming value is replaced on the deployed endpoint. Requests with no valid trusted address fail closed, and a bare local Functions endpoint is unsuitable for a real email-send test without a trusted proxy. A public code-request endpoint can still be used to consume the allowed send budget. [Supabase Edge log fields](https://supabase.com/docs/guides/observability/log-field-reference)
- Public Auth endpoints must be blocked from sending email by the hook. Even if another Auth flow produces a session, draft access and publishing require a session ID admitted by this Edge Function. RLS denies draft reads to other sessions and grants public read access only to published versions. Save and publish RPCs repeat the owner check and use draft revisions to catch concurrent edits. [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- The owner address and verification codes are absent from frontend configuration and Edge responses. Supabase’s authenticated account data may include the owner’s own email. The browser stores authenticated session tokens to support restoration, so serve the site over HTTPS and protect the origin against script injection. The mail provider necessarily sees the message it delivers.

Run `npm test`, `npm run lint`, and `npm run build` for the application.

## Website document validation and recovery

Apply `20261204000500_validate_website_documents.sql` with `supabase db push` after reviewing it in staging. Run `supabase test db` against the local Supabase stack. This migration needs no new environment variables, Edge Function deployment, or frontend configuration.

Draft saves and publication inserts validate schema-version-1 documents in PostgreSQL. The existing media reference triggers check asset availability under the same lock used for deletion. A validation or media failure rolls back the entire write, including any draft revision change. The migration leaves existing draft and published rows intact. A historical document that fails validation stays in history and cannot be restored or published again.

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
