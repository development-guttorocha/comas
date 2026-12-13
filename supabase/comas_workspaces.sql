-- Espaços (tenants) e membros do Comas. Idempotente: pode rodar de novo.
-- Rode antes de convidar pessoas para um espaço novo. Sem estas tabelas, o Comas continua
-- funcionando com um espaço só ("default"), cujos membros vêm de ALLOWED_ADMIN_EMAILS (donos)
-- e dos e-mails convidados em /admin/chaves (editores).
begin;
set local lock_timeout = '5s';

create table if not exists public.comas_workspaces (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
  name text not null check (char_length(name) between 1 and 80),
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.comas_workspace_members (
  workspace_id text not null references public.comas_workspaces (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 200),
  role text not null check (role in ('owner', 'editor')),
  invited_by text,
  created_at timestamptz not null default now(),
  primary key (workspace_id, email)
);

create index if not exists comas_workspace_members_email_idx
  on public.comas_workspace_members (email);

-- O espaço atual, com o id que os dados de hoje já usam (social_settings id = 'default').
insert into public.comas_workspaces (id, name)
values ('default', 'Texto em Ciclo')
on conflict (id) do nothing;

alter table public.comas_workspaces enable row level security;
alter table public.comas_workspace_members enable row level security;
revoke all on public.comas_workspaces, public.comas_workspace_members from public, anon, authenticated;
grant select, insert, update, delete on public.comas_workspaces, public.comas_workspace_members to service_role;

notify pgrst, 'reload schema';
commit;
