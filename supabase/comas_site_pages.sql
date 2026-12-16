-- Apply after supabase/comas_workspaces.sql before enabling dedicated draft/published site pages in Izibizi.
-- Safe to run multiple times (including as an in-place upgrade from the single-tenant table);
-- table remains service_role-only under RLS.
begin;
set local lock_timeout = '5s';

create table if not exists public.comas_site_pages (
  workspace_id text not null default 'default' references public.comas_workspaces (id) on delete cascade,
  slug text not null,
  schema_version integer not null default 2 check (schema_version >= 2),
  niche text not null default 'education' check (niche in ('education', 'health', 'aesthetics', 'custom')),
  template_id text not null default 'landing' check (char_length(template_id) between 1 and 64),
  draft_doc jsonb not null check (jsonb_typeof(draft_doc) = 'object'),
  published_doc jsonb check (published_doc is null or jsonb_typeof(published_doc) = 'object'),
  previous_published_doc jsonb check (previous_published_doc is null or jsonb_typeof(previous_published_doc) = 'object'),
  draft_revision uuid not null,
  has_unpublished_changes boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, slug),
  constraint comas_site_pages_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$')
);

alter table public.comas_site_pages
  add column if not exists workspace_id text not null default 'default'
  references public.comas_workspaces (id) on delete cascade;

do $$
declare
  pk_name text;
  pk_cols text[];
begin
  select c.conname,
         array_agg(a.attname::text order by k.ord)
    into pk_name, pk_cols
    from pg_constraint c
    join unnest(c.conkey) with ordinality as k(attnum, ord) on true
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
   where c.conrelid = 'public.comas_site_pages'::regclass
     and c.contype = 'p'
   group by c.conname;

  if pk_cols is distinct from array['workspace_id', 'slug']::text[] then
    if pk_name is not null then
      execute format('alter table public.comas_site_pages drop constraint %I', pk_name);
    end if;
    alter table public.comas_site_pages add primary key (workspace_id, slug);
  end if;
end
$$;

drop index if exists public.comas_site_pages_updated_idx;
drop index if exists public.comas_site_pages_published_idx;

create index if not exists comas_site_pages_workspace_updated_idx
  on public.comas_site_pages (workspace_id, updated_at desc, slug asc);

create index if not exists comas_site_pages_workspace_published_idx
  on public.comas_site_pages (workspace_id, published_at desc)
  where published_doc is not null;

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

drop trigger if exists guard_workspace_id on public.comas_site_pages;
create trigger guard_workspace_id
  before update on public.comas_site_pages
  for each row execute function public.guard_workspace_id();

alter table public.comas_site_pages enable row level security;
revoke all on table public.comas_site_pages from public, anon, authenticated;
grant select, insert, update, delete on table public.comas_site_pages to service_role;

notify pgrst, 'reload schema';
commit;
