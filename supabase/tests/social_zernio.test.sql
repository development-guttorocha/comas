-- Execute somente em banco descartável como postgres.
create role anon;
create role authenticated;
create role service_role bypassrls;
\ir ../social_zernio.sql
\ir ../social_zernio_content_type.sql
\ir ../social_zernio_content_type.sql

do $$
begin
  if has_table_privilege('anon', 'public.social_zernio_calendar', 'SELECT') or
     has_table_privilege('authenticated', 'public.social_zernio_events', 'INSERT') or
     has_table_privilege('authenticated', 'public.social_zernio_schedules', 'SELECT') then
    raise exception 'A integração deve ser acessível somente pelo servidor';
  end if;
end $$;

set role service_role;

insert into public.social_zernio_schedules
  (id, profile_id, studio_post_id, account_id, scheduled_for, payload_hash, remote_id, remote_status, remote_updated_at)
values
  ('4a6a6624-2f38-47fa-8586-39442f07f23b', 'profile-1', 'studio-1', 'account-1', '2027-01-01 12:00:00Z',
   'fingerprint', 'remote-1', 'scheduled', '2027-01-01 11:00:00Z');

insert into public.social_zernio_events (id, profile_id, remote_id, account_id, status, occurred_at)
values
  ('valid-event', 'profile-1', 'remote-1', 'account-1', 'published', '2027-01-01 12:00:07Z'),
  ('old-event', 'profile-1', 'remote-1', 'account-1', 'scheduled', '2027-01-01 11:09:00Z'),
  ('other-profile', 'profile-2', 'remote-1', 'account-1', 'failed', '2027-01-01 12:10:00Z'),
  ('other-account', 'profile-1', 'remote-1', 'account-2', 'failed', '2027-01-01 12:11:00Z'),
  ('valid-event', 'profile-1', 'remote-1', 'account-1', 'failed', '2027-01-01 12:20:00Z')
on conflict (id) do nothing;

do $$
begin
  if (select status from public.social_zernio_calendar) is distinct from 'published' then
    raise exception 'A entrega duplicada, fora de ordem ou de outro destino alterou o estado';
  end if;
  if (select count(*) from public.social_zernio_events) <> 4 then
    raise exception 'A chave única não deduplicou o evento';
  end if;
end $$;

update public.social_zernio_schedules set remote_status = 'published', remote_updated_at = '2027-01-01 12:25:00Z';
do $$
begin
  if (select status_updated_at from public.social_zernio_calendar) is distinct from '2027-01-01 12:25:00Z'::timestamptz then
    raise exception 'A reconciliação posterior deveria prevalecer sobre eventos anteriores';
  end if;
  if (select content_type from public.social_zernio_calendar) is distinct from 'feed' then
    raise exception 'Agendamentos existentes devem receber content_type = feed por padrão';
  end if;
end $$;

-- Deve permitir agendar Story no mesmo horário de um Feed do mesmo post.
insert into public.social_zernio_schedules
  (id, profile_id, studio_post_id, account_id, scheduled_for, payload_hash, content_type, remote_id, remote_status, remote_updated_at)
values
  ('8b7b7735-3a49-48ab-9697-4a553a18a34c', 'profile-1', 'studio-1', 'account-1', '2027-01-01 12:00:00Z',
   'fingerprint-story', 'story', 'remote-story-1', 'scheduled', '2027-01-01 11:05:00Z');

do $$
begin
  if (select count(*) from public.social_zernio_calendar where studio_post_id = 'studio-1') <> 2 then
    raise exception 'Feed e Story do mesmo post no mesmo horário deveriam coexistir';
  end if;
  if (select content_type from public.social_zernio_calendar where id = '8b7b7735-3a49-48ab-9697-4a553a18a34c') is distinct from 'story' then
    raise exception 'A view deve expor content_type = story';
  end if;
end $$;
