-- Add fields used by the current Wedding Journal UI without dropping existing data.

alter table public.wedding_settings
add column if not exists created_at timestamptz default now();

alter table public.guests
add column if not exists estimated_pax integer default 0;

alter table public.vendors
add column if not exists image_url text;

alter table public.vendors
add column if not exists expense_id uuid references public.expenses(id) on delete set null;

alter table public.expenses
add column if not exists vendor_id uuid references public.vendors(id) on delete set null;

alter table public.hantaran_items
add column if not exists amount numeric(12,2);

alter table public.hantaran_items
add column if not exists product_url text;

alter table public.timeline_events
add column if not exists phase text;

alter table public.timeline_events
add column if not exists category text;

-- Keep the couple workspace private: access remains through the Edge Functions only.

alter table public.wedding_settings enable row level security;
alter table public.tasks enable row level security;
alter table public.expenses enable row level security;
alter table public.guests enable row level security;
alter table public.vendors enable row level security;
alter table public.payments enable row level security;
alter table public.hantaran_items enable row level security;
alter table public.timeline_events enable row level security;
alter table public.inspirations enable row level security;
alter table public.documents enable row level security;
alter table public.gifts enable row level security;
alter table public.access_sessions enable row level security;
