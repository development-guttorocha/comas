-- Apply before enabling Documentos. The admin workspace is shared by the allowed Comas accounts.
begin;
set local lock_timeout = '5s';

create table if not exists public.comas_documents (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 160),
  blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(blocks) = 'array'),
  revision uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists comas_documents_list_idx
  on public.comas_documents (updated_at desc, id desc);

alter table public.comas_documents enable row level security;
revoke all on table public.comas_documents from public, anon, authenticated;
grant select, insert, update on table public.comas_documents to service_role;

notify pgrst, 'reload schema';
commit;
