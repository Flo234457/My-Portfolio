create table public.website_drafts (
    site_key text primary key check (site_key ~ '^[a-z0-9-]+$'),
    owner_id uuid references auth.users (id) on delete set null,
    document jsonb not null check (
        (jsonb_typeof(document) = 'object'
         and document -> 'schemaVersion' = '1'::jsonb
         and jsonb_typeof(document #> '{site,pages}') = 'array'
         and jsonb_typeof(document #> '{site,navigation}') = 'array') is true
    ),
    updated_at timestamptz not null default now()
);

create table public.website_versions (
    site_key text not null check (site_key ~ '^[a-z0-9-]+$'),
    version bigint not null check (version > 0),
    document jsonb not null check (
        (jsonb_typeof(document) = 'object'
         and document -> 'schemaVersion' = '1'::jsonb
         and jsonb_typeof(document #> '{site,pages}') = 'array'
         and jsonb_typeof(document #> '{site,navigation}') = 'array') is true
    ),
    published_at timestamptz not null default now(),
    primary key (site_key, version)
);

alter table public.website_drafts enable row level security;
alter table public.website_versions enable row level security;

revoke all on table public.website_drafts, public.website_versions from public, anon, authenticated;
grant select on table public.website_versions to anon, authenticated;

create policy "Public can read published snapshots"
on public.website_versions for select
to anon, authenticated
using (true);

-- Draft access and all client writes remain locked until owner authorization exists.
