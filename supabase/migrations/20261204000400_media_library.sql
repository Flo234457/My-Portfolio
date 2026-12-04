insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', false, 10000000,
        array['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
on conflict (id) do update set public = false,
    file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create table public.media_assets (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(btrim(name)) between 1 and 200),
    alt text not null default '' check (char_length(alt) <= 500),
    mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/gif', 'image/webp')),
    size_bytes bigint not null check (size_bytes between 1 and 10000000),
    status text not null default 'pending' check (status in ('pending', 'ready', 'deleting')),
    created_at timestamptz not null default now()
);
alter table public.media_assets enable row level security;
revoke all on public.media_assets from public, anon, authenticated;
grant select, update(name, alt) on public.media_assets to authenticated;
create policy "Owner reads media metadata" on public.media_assets for select to authenticated
    using ((select public.is_website_owner()));
create policy "Owner updates media metadata" on public.media_assets for update to authenticated
    using ((select public.is_website_owner()) and status = 'ready')
    with check ((select public.is_website_owner()) and status = 'ready');

create table portfolio_private.media_references (
    site_key text not null,
    version bigint not null,
    asset_id uuid not null references public.media_assets(id),
    primary key (site_key, version, asset_id)
);
create index media_references_by_asset on portfolio_private.media_references (asset_id, version);
alter table portfolio_private.media_references enable row level security;

create function portfolio_private.sync_media_references()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
    snapshot_version bigint := 0;
    asset uuid;
begin
    perform pg_advisory_xact_lock(189318761, 2);
    if tg_op = 'DELETE' then
        if tg_table_name = 'website_versions' then snapshot_version := old.version; end if;
        delete from portfolio_private.media_references where site_key = old.site_key and version = snapshot_version;
        return old;
    end if;
    if tg_table_name = 'website_versions' then snapshot_version := new.version; end if;
    delete from portfolio_private.media_references where site_key = new.site_key and version = snapshot_version;
    for asset in
        select distinct (value #>> '{}')::uuid
        from jsonb_path_query(new.document, 'lax $.site.**.mediaId') as references_(value)
        where jsonb_typeof(value) = 'string'
    loop
        if not exists (select 1 from public.media_assets where id = asset and status = 'ready') then
            raise exception 'This website references a media asset that is unavailable' using errcode = '23503';
        end if;
        insert into portfolio_private.media_references values (new.site_key, snapshot_version, asset);
    end loop;
    return new;
end;
$$;
create trigger draft_media_references after insert or update of document or delete on public.website_drafts
for each row execute function portfolio_private.sync_media_references();
create trigger published_media_references after insert or update of document or delete on public.website_versions
for each row execute function portfolio_private.sync_media_references();

create function public.create_media_asset(p_name text, p_mime_type text, p_size_bytes bigint)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare asset_id uuid;
begin
    if not public.is_website_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
    insert into public.media_assets (name, mime_type, size_bytes)
    values (btrim(p_name), p_mime_type, p_size_bytes) returning id into asset_id;
    return asset_id;
end;
$$;

create function public.complete_media_upload(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
    if not public.is_website_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(189318761, 2);
    update public.media_assets a set status = 'ready'
    where a.id = p_id and a.status = 'pending' and exists (
        select 1 from storage.objects o where o.bucket_id = 'portfolio-media' and o.name = a.id::text
          and o.metadata ->> 'mimetype' = a.mime_type and (o.metadata ->> 'size')::bigint = a.size_bytes
    );
    if not found then raise exception 'Upload is missing or its file details do not match' using errcode = '22023'; end if;
end;
$$;

create function public.begin_media_delete(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
    if not public.is_website_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(189318761, 2);
    if exists (select 1 from portfolio_private.media_references where asset_id = p_id) then
        raise exception 'This asset is used by a saved draft or published version' using errcode = '23503';
    end if;
    update public.media_assets set status = 'deleting' where id = p_id;
end;
$$;

create function public.finish_media_delete(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
    if not public.is_website_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(189318761, 2);
    if exists (select 1 from storage.objects where bucket_id = 'portfolio-media' and name = p_id::text) then
        raise exception 'Storage object still exists' using errcode = '22023';
    end if;
    delete from public.media_assets where id = p_id and status = 'deleting';
end;
$$;

revoke all on function public.create_media_asset(text, text, bigint), public.complete_media_upload(uuid),
    public.begin_media_delete(uuid), public.finish_media_delete(uuid) from public, anon;
grant execute on function public.create_media_asset(text, text, bigint), public.complete_media_upload(uuid),
    public.begin_media_delete(uuid), public.finish_media_delete(uuid) to authenticated;

create function public.portfolio_media_is_published(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
    select exists (
        select 1 from portfolio_private.media_references r
        join public.media_assets a on a.id = r.asset_id
        where a.id::text = p_name and a.status = 'ready' and r.version > 0
    );
$$;

create function public.portfolio_media_can_insert(p_name text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
    if not public.is_website_owner() then return false; end if;
    perform pg_advisory_xact_lock(189318761, 2);
    return exists (select 1 from public.media_assets where id::text = p_name and status = 'pending');
end;
$$;

revoke all on function public.portfolio_media_is_published(text), public.portfolio_media_can_insert(text) from public, anon, authenticated;
grant execute on function public.portfolio_media_is_published(text) to anon, authenticated;
grant execute on function public.portfolio_media_can_insert(text) to authenticated;

create policy "Portfolio media reads" on storage.objects for select to anon, authenticated
    using (bucket_id = 'portfolio-media');
create policy "Portfolio media read guard for visitors" on storage.objects as restrictive for select to anon
    using (bucket_id <> 'portfolio-media' or public.portfolio_media_is_published(name));
create policy "Portfolio media read guard for sessions" on storage.objects as restrictive for select to authenticated
    using (bucket_id <> 'portfolio-media' or (select public.is_website_owner()) or public.portfolio_media_is_published(name));
create policy "Portfolio media does not issue signed download URLs" on storage.objects as restrictive for select to anon, authenticated
    using (bucket_id <> 'portfolio-media' or not storage.allow_any_operation(array['object.sign', 'object.sign_many', 'render.image_sign']));
create policy "Portfolio media uploads" on storage.objects for insert to authenticated
    with check (bucket_id = 'portfolio-media');
create policy "Portfolio media upload guard" on storage.objects as restrictive for insert to authenticated
    with check (bucket_id <> 'portfolio-media' or (
        storage.allow_only_operation('object.upload') and public.portfolio_media_can_insert(name)
    ));
create policy "Portfolio media deletion" on storage.objects for delete to authenticated
    using (bucket_id = 'portfolio-media');
create policy "Portfolio media delete guard" on storage.objects as restrictive for delete to authenticated
    using (bucket_id <> 'portfolio-media' or ((select public.is_website_owner()) and exists (
        select 1 from public.media_assets a where a.id::text = storage.objects.name and a.status = 'deleting'
    )));
create policy "Portfolio media is immutable" on storage.objects as restrictive for update to anon, authenticated
    using (bucket_id <> 'portfolio-media') with check (bucket_id <> 'portfolio-media');
create policy "Visitors cannot upload portfolio media" on storage.objects as restrictive for insert to anon
    with check (bucket_id <> 'portfolio-media');
create policy "Visitors cannot delete portfolio media" on storage.objects as restrictive for delete to anon
    using (bucket_id <> 'portfolio-media');
