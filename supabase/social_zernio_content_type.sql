-- Migração aditiva e reversível: adiciona coluna content_type ('feed' | 'story') em social_zernio_schedules.
-- Pré-requisito: supabase/social_zernio.sql já aplicado.
-- Segura para agendamentos existentes: ADD COLUMN ... NOT NULL DEFAULT 'feed' não altera linhas existentes
-- e no PostgreSQL 11+ é metadata-only (sem reescrita em massa da tabela).
--
-- Verificação ANTES (somente leitura):
--   select count(*) as total_before,
--          count(*) filter (where remote_status = 'scheduled') as scheduled_before
--   from public.social_zernio_schedules;
--
-- Verificação DEPOIS (somente leitura):
--   select count(*) as total_after,
--          count(*) filter (where content_type = 'feed') as feed_after,
--          count(*) filter (where remote_status = 'scheduled') as scheduled_after
--   from public.social_zernio_schedules;
--   select content_type, count(*) from public.social_zernio_calendar group by content_type;

begin;

alter table public.social_zernio_schedules
  add column if not exists content_type text not null default 'feed';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.social_zernio_schedules'::regclass
      and conname = 'social_zernio_schedules_content_type_check'
  ) then
    alter table public.social_zernio_schedules
      add constraint social_zernio_schedules_content_type_check
      check (content_type in ('feed', 'story'));
  end if;
end $$;

-- Substitui a unicidade antiga de 4 colunas por um índice único de 5 colunas (incluindo content_type),
-- permitindo agendar Feed e Story do mesmo post no mesmo horário sem colisão.
do $$
declare
  old_constraint text;
begin
  select c.conname into old_constraint
  from pg_constraint c
  where c.conrelid = 'public.social_zernio_schedules'::regclass
    and c.contype = 'u'
    and (
      select array_agg(a.attname::text order by k.ord)
      from unnest(c.conkey) with ordinality as k(attnum, ord)
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
    ) = array['profile_id', 'studio_post_id', 'account_id', 'scheduled_for'];

  if old_constraint is not null then
    execute format('alter table public.social_zernio_schedules drop constraint %I', old_constraint);
  end if;
end $$;

create unique index if not exists social_zernio_schedule_slot
  on public.social_zernio_schedules (profile_id, studio_post_id, account_id, scheduled_for, content_type);

-- Adiciona content_type ao final da view (compatível com CREATE OR REPLACE VIEW sem DROP VIEW).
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

revoke all on public.social_zernio_calendar from public, anon, authenticated;
grant select on public.social_zernio_calendar to service_role;

commit;

-- =============================================================================
-- PLANO DE ROLLBACK (somente se necessário reverter a coluna content_type)
-- Atenção: só execute se não houver agendamentos 'story' colidindo no mesmo
-- (profile_id, studio_post_id, account_id, scheduled_for) de um 'feed'.
-- =============================================================================
-- begin;
-- drop view if exists public.social_zernio_calendar;
-- create view public.social_zernio_calendar
-- with (security_invoker = true) as
-- select s.id, s.profile_id, s.studio_post_id, s.account_id, s.scheduled_for, s.remote_id,
--   coalesce(event.status, s.remote_status, 'pending_confirmation') as status,
--   coalesce(event.occurred_at, s.remote_updated_at) as status_updated_at
-- from public.social_zernio_schedules s
-- left join lateral (
--   select e.status, e.occurred_at
--   from public.social_zernio_events e
--   where e.profile_id = s.profile_id and e.remote_id = s.remote_id and e.account_id = s.account_id
--     and (
--       e.occurred_at > s.remote_updated_at
--       or (e.occurred_at = s.remote_updated_at and s.remote_status = 'scheduled' and e.status <> 'scheduled')
--     )
--     and (e.status <> 'scheduled' or s.remote_status = 'scheduled')
--   order by e.occurred_at desc, (e.status <> 'scheduled') desc, e.id
--   limit 1
-- ) event on true;
-- revoke all on public.social_zernio_calendar from public, anon, authenticated;
-- grant select on public.social_zernio_calendar to service_role;
-- drop index if exists public.social_zernio_schedule_slot;
-- alter table public.social_zernio_schedules
--   add constraint social_zernio_schedules_profile_id_studio_post_id_account_id__key
--   unique (profile_id, studio_post_id, account_id, scheduled_for);
-- alter table public.social_zernio_schedules
--   drop constraint if exists social_zernio_schedules_content_type_check;
-- alter table public.social_zernio_schedules
--   drop column if exists content_type;
-- commit;
