-- Apply after comas_documents.sql and before deploying the Documentos trash UI.
begin;
set local lock_timeout = '5s';

alter table public.comas_documents
  add column if not exists deleted_at timestamptz;

create index if not exists comas_documents_deleted_at_idx
  on public.comas_documents (deleted_at)
  where deleted_at is not null;

-- A late save cannot change a document after it has entered the trash.
-- Restoration only clears deleted_at and keeps the stored content intact.
create or replace function public.guard_trashed_comas_document()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.deleted_at is not null
    or old.deleted_at <= now() - interval '720 hours'
    or (to_jsonb(new) - 'deleted_at') is distinct from (to_jsonb(old) - 'deleted_at') then
    raise sqlstate 'PT409' using message = 'Este documento está na lixeira. Restaure-o antes de editar.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_trashed_comas_document on public.comas_documents;
create trigger guard_trashed_comas_document
  before update on public.comas_documents
  for each row when (old.deleted_at is not null)
  execute function public.guard_trashed_comas_document();

-- Only the scheduled database job may permanently remove expired documents.
revoke delete on public.comas_documents from service_role;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'comas-purge-documents-trash',
  '*/15 * * * *',
  $$ delete from public.comas_documents where deleted_at <= now() - interval '720 hours' $$
);

notify pgrst, 'reload schema';
commit;
