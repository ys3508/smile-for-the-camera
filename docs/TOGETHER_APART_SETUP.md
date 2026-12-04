# Together, Apart setup

The UI is fully usable without a backend through portable invitation and completion files. Private invitation links activate only after Supabase is configured.

## Supabase private-link setup

1. Create or choose a Supabase project. Do not place its service-role key in this repository or in any `VITE_` variable.
2. Install the Supabase CLI and link the project.
3. Run `supabase db push` to apply `supabase/migrations/202612030001_together_apart.sql`.
4. Set the Edge Function-only origin restriction, for example `supabase secrets set ALLOWED_ORIGIN=https://your-site.example`.
5. Deploy with `supabase functions deploy together-apart --no-verify-jwt`.
6. Copy `.env.example` to `.env.local` and fill in the project URL and public anon key.
7. Rebuild the Vite app.

Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into the Edge Function. Never copy the service-role key to the frontend.

## Retention

Every read checks the seven-day expiration. Run `select public.delete_expired_together_apart();` daily using Supabase Cron (or another trusted scheduled job) to physically remove expired objects and metadata. A creator can also delete early through the token-gated `delete` action. The browser stores only creator access tokens in local storage, automatically hiding expired sessions from the UI.

## Local fallback

The host downloads an invitation file and sends it to the guest. The guest opens it in Together, Apart, takes four photos, downloads the final strip, and sends the generated completion file back. The host opens that completion in the same waiting screen. These files contain the selected photos: transport them through a channel both participants trust and delete them when finished.

## Manual fallback test

1. Run `npm run dev`, enter the Sweet Side, and choose **Together, Apart**.
2. Choose **Make an invitation**, take four photos, review them, tick the consent box, and download the invitation letter.
3. Open the site in a different browser or private profile. Choose **Together, Apart → Open invitation file** and select that letter.
4. Take four guest photos, review and consent, then download the shared PNG and completion letter.
5. Return to the first browser, choose **Open returned completion**, and select the completion letter. Confirm the same PNG downloads there.
6. For camera-free local testing, add `?mock=1` to the development URL. This development-only mode generates four labeled smiley frames.

Malformed files, mismatched completions, files over 8 MB, photos over 1.5 MB, and expired or overlong invitations are rejected before use.
