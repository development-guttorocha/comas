-- Apply after social_studio.sql and social_post_trash.sql. Only service_role can access this integration.
begin;

create table if not exists public.social_zernio_schedules (
  id uuid primary key,
  profile_id text not null,
  studio_post_id text not null,
  account_id text not null,
  scheduled_for timestamptz not null,
  payload_hash text not null,
  created_at timestamptz not null default now(),
  remote_id text unique,
  remote_status text,
  remote_updated_at timestamptz,
  content_type text not null default 'feed' check (content_type in ('feed', 'story'))
);

create unique index if not exists social_zernio_schedule_slot
  on public.social_zernio_schedules (profile_id, studio_post_id, account_id, scheduled_for, content_type);

create index if not exists social_zernio_schedule_range
  on public.social_zernio_schedules (profile_id, scheduled_for, id);

create table if not exists public.social_zernio_events (
  id text primary key,
  profile_id text not null,
  remote_id text not null,
  account_id text not null,
  status text not null check (status in ('scheduled', 'published', 'partial', 'failed', 'cancelled')),
  occurred_at timestamptz not null
);

create index if not exists social_zernio_events_latest
  on public.social_zernio_events (profile_id, remote_id, account_id, occurred_at desc);

create or replace view public.social_zernio_calendar
with (security_invoker = true) as
select s.id, s.profile_id, s.studio_post_id, s.account_id, s.scheduled_for, s.remote_id,
  coalesce(event.status, s.remote_status, 'pending_confirmation') as status,
  coalesce(event.occurred_at, s.remote_updated_at) as status_updated_at,
  s.content_type
from public.social_zernio_schedules s
left join lateral (
  select e.status, e.occurred_at
  from public.social_zernio_events e
  where e.profile_id = s.profile_id and e.remote_id = s.remote_id and e.account_id = s.account_id
    and (
      e.occurred_at > s.remote_updated_at
      or (e.occurred_at = s.remote_updated_at and s.remote_status = 'scheduled' and e.status <> 'scheduled')
    )
    and (e.status <> 'scheduled' or s.remote_status = 'scheduled')
  order by e.occurred_at desc, (e.status <> 'scheduled') desc, e.id
  limit 1
) event on true;

alter table public.social_zernio_schedules enable row level security;
alter table public.social_zernio_events enable row level security;
revoke all on public.social_zernio_schedules, public.social_zernio_events, public.social_zernio_calendar
  from public, anon, authenticated;
grant select, insert, update on public.social_zernio_schedules to service_role;
grant select, insert on public.social_zernio_events to service_role;
grant select on public.social_zernio_calendar to service_role;

commit;
