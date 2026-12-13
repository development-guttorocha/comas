-- Separa os dados por espaço. Rode DEPOIS de supabase/comas_workspaces.sql e ANTES de publicar o app
-- desta versão: o app passa a filtrar por workspace_id, e sem a coluna as listas respondem erro.
-- Idempotente. Tudo o que já existe fica no espaço 'default' (Texto em Ciclo).
begin;
set local lock_timeout = '5s';

alter table public.social_posts
  add column if not exists workspace_id text not null default 'default'
  references public.comas_workspaces (id);
create index if not exists social_posts_workspace_updated_idx
  on public.social_posts (workspace_id, updated_at desc);

alter table public.comas_documents
  add column if not exists workspace_id text not null default 'default'
  references public.comas_workspaces (id);
create index if not exists comas_documents_workspace_list_idx
  on public.comas_documents (workspace_id, updated_at desc, id desc);

-- Os ids de posts e documentos continuam únicos no banco todo. Um upsert com o id de um post de outro
-- espaço vira UPDATE; esta trava impede que ele troque o dono (e o conteúdo) desse post.
create or replace function public.guard_workspace_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.workspace_id is distinct from old.workspace_id then
    raise sqlstate 'PT403' using message = 'Este item pertence a outro espaço.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_workspace_id on public.social_posts;
create trigger guard_workspace_id
  before update on public.social_posts
  for each row execute function public.guard_workspace_id();

drop trigger if exists guard_workspace_id on public.comas_documents;
create trigger guard_workspace_id
  before update on public.comas_documents
  for each row execute function public.guard_workspace_id();

notify pgrst, 'reload schema';
commit;
