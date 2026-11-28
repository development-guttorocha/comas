-- Execute no SQL Editor do Supabase depois de social_studio.sql e antes do deploy do app.
begin;

alter table public.social_posts add column if not exists deleted_at timestamptz;
create index if not exists social_posts_deleted_at_idx
  on public.social_posts (deleted_at) where deleted_at is not null;

-- O aplicativo move e restaura via UPDATE. Só o job usa DELETE.
revoke delete on public.social_posts from service_role;

-- Um autosave atrasado não pode sobrescrever o conteúdo de um post na lixeira.
create or replace function public.guard_trashed_social_post()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.deleted_at is not null
    or (to_jsonb(new) - 'deleted_at') is distinct from (to_jsonb(old) - 'deleted_at') then
    raise sqlstate 'PT409' using message = 'Este post está na lixeira. Restaure-o antes de editar.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_trashed_social_post on public.social_posts;
create trigger guard_trashed_social_post
  before update on public.social_posts
  for each row when (old.deleted_at is not null)
  execute function public.guard_trashed_social_post();

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'comas-purge-social-post-trash',
  '*/15 * * * *',
  $$ delete from public.social_posts where deleted_at <= now() - interval '720 hours' $$
);

commit;
