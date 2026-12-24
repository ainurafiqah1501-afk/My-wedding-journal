# The Wedding Journal

Ainur & Afiq's private wedding-planning workspace. This repository contains a responsive React/Vite frontend and a Supabase schema/Edge Function starter.

## Run the preview

```bash
npm install
cp .env.example .env
npm run dev
```

Without Supabase credentials, the interface opens in preview mode and supports browser-local demo records that remain on that same browser/device. Demo mode is not shared cloud persistence and is not suitable as the only copy of important wedding records.

## Connect the shared cloud workspace

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Deploy the Edge Functions `wedding-access` and `wedding-data`.
4. Set Edge Function secrets:
   - `WEDDING_PASSWORD` to the shared password (never put it in frontend code).
   - `ALLOWED_ORIGIN` to your deployed website origin.
5. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env` for local development and to your hosting provider's environment settings.
6. Deploy the frontend to Vercel, Netlify or another static host.

## Security and current limitations

The frontend sends its short-lived access token to the `wedding-data` Edge Function. That function hashes and validates the token against `access_sessions`, then performs allow-listed table operations with the server-side service role key. Keep `SUPABASE_SERVICE_ROLE_KEY` only in Supabase Edge Function secrets. Never add it to Vercel environment variables or frontend code. Keep Row Level Security enabled and do not add public/anon table policies.

The current release still does not include private file uploads, image cropping/reordering, atomic gift reservations, payment instalment history, or a full realtime subscription layer. Shared data refreshes periodically while the app is open. Complete two-device acceptance tests and a security review before storing sensitive personal documents.

## Current implementation scope

- Responsive editorial-style interface and private entry screen.
- Dashboard summaries and wedding settings form.
- CRUD UI for checklist, budget, guests, vendors, payments, hantaran, timeline, inspiration, documents and gift wishlist.
- Supabase table schema and shared-workspace data model.
- Password access gate and token-validated CRUD Edge Function.
- Browser-local preview persistence, Hantaran side totals and category presets, and upcoming payment overview.

## Next production steps

- Add private Storage buckets and signed upload/download flows for images, receipts and documents.
- Add atomic gift reservations and payment instalment history tables.
- Add expense linking for hantaran transfer, image cropping/reordering, exports and realtime subscriptions.
- Run two-device acceptance tests and security review before adding actual personal documents or financial details.
