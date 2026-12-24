-- THE WEDDING JOURNAL: shared workspace schema
create extension if not exists pgcrypto;

create table if not exists public.wedding_settings (
  id uuid primary key default gen_random_uuid(),
  title text default 'The Wedding of Ainur & Afiq',
  bride_name text default 'Ainur',
  groom_name text default 'Afiq',
  wedding_date date,
  akad_date date,
  reception_date date,
  venue text,
  venue_address text,
  theme text,
  colour_palette text,
  budget numeric(12,2) default 0,
  notes text,
  updated_at timestamptz default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(), title text not null, description text,
  category text, assigned_to text, priority text, start_date date, due_date date,
  status text default 'Not Started', notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(), name text not null, category text, vendor text,
  planned_amount numeric(12,2) default 0, actual_amount numeric(12,2) default 0,
  deposit_paid numeric(12,2) default 0, payment_due date, notes text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(), name text not null, phone text, group_name text,
  category text, plus_ones integer default 0, invitation_status text default 'Not Sent',
  rsvp_status text default 'Pending', notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(), name text not null, category text, contact_person text,
  phone text, whatsapp text, email text, social_media text, website text,
  quoted_price numeric(12,2), agreed_price numeric(12,2), booking_status text,
  payment_status text, notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(), title text not null, vendor text, expense_id uuid references public.expenses(id) on delete set null,
  total_amount numeric(12,2) default 0, deposit_amount numeric(12,2) default 0,
  amount_paid numeric(12,2) default 0, due_date date, paid_date date, method text,
  status text default 'Unpaid', notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.hantaran_items (
  id uuid primary key default gen_random_uuid(), side text not null, name text not null, category text,
  description text, quantity integer default 1, unit_price numeric(12,2) default 0,
  status text default 'Not Started', notes text, image_url text, expense_id uuid references public.expenses(id) on delete set null,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.timeline_events (
  id uuid primary key default gen_random_uuid(), title text not null, event_date date, start_time time,
  end_time time, location text, description text, person_in_charge text, status text, notes text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.inspirations (
  id uuid primary key default gen_random_uuid(), title text not null, description text, category text,
  image_url text, notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(), name text not null, category text, description text,
  file_url text, file_path text, notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(), name text not null, description text, product_url text,
  image_url text, price numeric(12,2), category text, variation text, notes text,
  status text default 'Available', reserved_by text, created_at timestamptz default now(), updated_at timestamptz default now()
);

-- Single private couple workspace. Requests are authorised by a server-verified access token.
create table if not exists public.access_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text unique not null,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);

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

-- The frontend anon key alone cannot access data. The Edge Function validates the
-- shared password and issues a short-lived token. For production, proxy CRUD through
-- Edge Functions or exchange this token for a Supabase custom JWT with role claims.
-- Do not add public/anon policies to these tables.
