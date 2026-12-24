# The Wedding Journal

Ainur & Afiq's private wedding-planning workspace. This repository contains a responsive React/Vite frontend and a Supabase schema/Edge Function starter.

## Run the preview

```bash
npm install
cp .env.example .env
npm run dev
```

Without Supabase credentials, the interface opens in preview mode and supports temporary in-session demo records. Demo mode is not cloud persistence and is not suitable for real wedding records.

## Connect the shared cloud workspace

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Deploy the Edge Function `wedding-access`.
4. Set Edge Function secrets:
   - `WEDDING_PASSWORD` to the shared password (never put it in frontend code).
   - `ALLOWED_ORIGIN` to your deployed website origin.
5. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env` for local development and to your hosting provider's environment settings.
6. Deploy the frontend to Vercel, Netlify or another static host.

## Important production security note

The password Edge Function is provided as the server-side access gate foundation. The frontend CRUD calls in this starter still need to be routed through authenticated Edge Functions or a Supabase custom-JWT exchange before enabling real database policies. Do not loosen Row Level Security or add public/anon table policies to make the UI appear connected. Configure storage buckets with equivalent private access checks before enabling uploads.

## Current implementation scope

- Responsive editorial-style interface and private entry screen.
- Dashboard summaries and wedding settings form.
- CRUD UI for checklist, budget, guests, vendors, payments, hantaran, timeline, inspiration, documents and gift wishlist.
- Supabase table schema and shared-workspace data model.
- Cloud access gate Edge Function starter.

## Next production steps

- Finish secure token-to-JWT/Edge Function CRUD authorization.
- Add private Storage buckets and signed upload/download flows for images, receipts and documents.
- Add atomic gift reservations and payment instalment history tables.
- Add expense linking for hantaran transfer, category management, image cropping/reordering, exports and real-time subscriptions.
- Run two-device acceptance tests and security review before adding actual personal documents or financial details.
