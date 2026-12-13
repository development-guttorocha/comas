-- Domínios do site público de cada espaço. Idempotente: pode rodar de novo.
-- Rode depois de comas_workspaces.sql. Um domínio que não está aqui continua mostrando o site do
-- espaço "default", como hoje. O domínio também precisa ser adicionado ao projeto na Vercel.
begin;
set local lock_timeout = '5s';

create table if not exists public.comas_workspace_domains (
  host text primary key check (host = lower(host) and host ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$' and char_length(host) <= 253),
  workspace_id text not null references public.comas_workspaces (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists comas_workspace_domains_workspace_idx
  on public.comas_workspace_domains (workspace_id);

alter table public.comas_workspace_domains enable row level security;
revoke all on public.comas_workspace_domains from public, anon, authenticated;
grant select, insert, delete on public.comas_workspace_domains to service_role;

notify pgrst, 'reload schema';
commit;
