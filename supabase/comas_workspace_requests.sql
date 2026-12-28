-- Plano de cada espaço e fila de pedidos de espaço. Idempotente: pode rodar de novo.
-- Rode depois de comas_workspaces.sql. Sem este arquivo o app continua funcionando: os pedidos chegam só
-- por e-mail e todo espaço aparece como gratuito.
begin;
set local lock_timeout = '5s';

-- plan: o primeiro espaço de cada pessoa é 'free'; do segundo em diante, 'paid'.
-- owner_email: a pessoa responsável, em cuja cota o espaço conta (outros donos não gastam a cota deles).
alter table public.comas_workspaces
  add column if not exists plan text not null default 'free' check (plan in ('free', 'paid')),
  add column if not exists owner_email text;

-- Espaços que já existem: continuam gratuitos, e o responsável é o dono mais antigo.
update public.comas_workspaces w
set owner_email = (
  select m.email from public.comas_workspace_members m
  where m.workspace_id = w.id and m.role = 'owner'
  order by m.created_at, m.email limit 1
)
where w.owner_email is null;

create index if not exists comas_workspaces_owner_email_idx on public.comas_workspaces (owner_email);

create table if not exists public.comas_workspace_requests (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
  space_name text not null check (char_length(space_name) between 1 and 80),
  email text not null check (email = lower(email) and char_length(email) between 3 and 200),
  person_name text,
  -- Telefone e redes informados no formulário. CPF/CNPJ e endereço postal ficam só no e-mail do pedido.
  contact jsonb not null default '{}'::jsonb check (jsonb_typeof(contact) = 'object'),
  origin text not null default 'site' check (origin in ('site', 'panel')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason text,
  workspace_id text references public.comas_workspaces (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);

-- A mesma pessoa não abre dois pedidos iguais ao mesmo tempo.
create unique index if not exists comas_workspace_requests_pending_key
  on public.comas_workspace_requests (email, slug) where status = 'pending';
create index if not exists comas_workspace_requests_status_idx
  on public.comas_workspace_requests (status, created_at desc);

alter table public.comas_workspace_requests enable row level security;
revoke all on public.comas_workspace_requests from public, anon, authenticated;
grant select, insert, update on public.comas_workspace_requests to service_role;

notify pgrst, 'reload schema';
commit;
