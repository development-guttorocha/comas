-- Apply before enabling the Google Calendar connection in Comas.
begin;
set local lock_timeout = '5s';

create table if not exists public.comas_google_calendar_connections (
  owner_email text primary key,
  encrypted_refresh_token text not null,
  google_account text not null,
  calendar_id text,
  calendar_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comas_google_calendar_owner_length check (char_length(owner_email) between 3 and 200),
  constraint comas_google_calendar_id_length check (calendar_id is null or char_length(calendar_id) between 1 and 1024)
);

alter table public.comas_google_calendar_connections enable row level security;
revoke all on table public.comas_google_calendar_connections from public, anon, authenticated;
grant select, insert, update, delete on table public.comas_google_calendar_connections to service_role;

notify pgrst, 'reload schema';
commit;
