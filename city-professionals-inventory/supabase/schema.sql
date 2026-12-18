-- Supabase PostgreSQL Schema for City Professionals Packers & Movers
-- Run this in your Supabase SQL Editor before deploying to Vercel.

create table if not exists public.inventory_submissions (
  id uuid primary key default gen_random_uuid(),
  submission_id text not null unique,
  client_request_id text unique,
  submitted_at timestamptz not null default now(),
  customer_name text not null,
  customer_mobile text not null,
  customer_email text,
  customer_details jsonb not null,
  shifting_details jsonb not null default '{}'::jsonb,
  pickup_details jsonb not null default '{}'::jsonb,
  delivery_details jsonb not null default '{}'::jsonb,
  room_wise_inventory jsonb not null default '[]'::jsonb,
  total_inventory_quantity integer not null default 0,
  status text not null default 'submitted',
  created_at timestamptz not null default now()
);

-- Indexes for fast lookup in a future admin dashboard
create index if not exists idx_inventory_submissions_submitted_at
  on public.inventory_submissions (submitted_at desc);

create index if not exists idx_inventory_submissions_status
  on public.inventory_submissions (status);

create index if not exists idx_inventory_submissions_mobile
  on public.inventory_submissions (customer_mobile);

-- Enable Row Level Security (RLS).
-- The backend uses the SUPABASE_SERVICE_ROLE_KEY which bypasses RLS,
-- while blocking any unauthenticated/anon browser access.
alter table public.inventory_submissions enable row level security;
