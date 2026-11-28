-- Aplicar depois de social_post_trash.sql e validar antes de publicar o calendário.
begin;
set local lock_timeout = '5s';

alter table public.social_posts add column if not exists planned_date date;

notify pgrst, 'reload schema';
commit;
