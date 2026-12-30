-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

create table if not exists public.reconciliations (
  id text primary key,
  -- The whole record as the app saves it. Null means the record was deleted.
  data jsonb,
  updated_at timestamptz not null,
  -- Copies of a few fields, so rows are readable in the Supabase dashboard.
  employee text generated always as (data ->> 'employee') stored,
  register text generated always as (data ->> 'register') stored,
  date text generated always as (data ->> 'date') stored
);

create table if not exists public.app_settings (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null
);

-- The most recently edited version wins, whatever order devices sync in.
create or replace function public.keep_latest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at <= old.updated_at then
    return null;
  end if;
  return new;
end;
$$;

create or replace trigger keep_latest before update on public.reconciliations
  for each row execute function public.keep_latest();
create or replace trigger keep_latest before update on public.app_settings
  for each row execute function public.keep_latest();

-- No policies: only the app's backend, which holds the secret key, has access.
alter table public.reconciliations enable row level security;
alter table public.app_settings enable row level security;
revoke all on public.reconciliations, public.app_settings from anon, authenticated;
grant select, insert, update on public.reconciliations, public.app_settings to service_role;
