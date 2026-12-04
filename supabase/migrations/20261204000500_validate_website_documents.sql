-- Keep this schema-version-1 validator in sync with src/storage/siteDocument.js.
create function portfolio_private.document_nonblank(value text)
returns boolean language sql immutable strict set search_path = ''
as $$
    select btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '';
$$;

create function portfolio_private.document_id_valid(value jsonb)
returns boolean language sql immutable set search_path = ''
as $$
    select case jsonb_typeof(value)
        when 'string' then portfolio_private.document_nonblank(value #>> '{}')
        when 'number' then (value::numeric = trunc(value::numeric)
            and abs(value::numeric) <= 9007199254740991)
        else false
    end;
$$;

create function portfolio_private.validate_document_settings(settings jsonb, depth integer default 0)
returns void language plpgsql set search_path = ''
as $$
declare
    setting record;
begin
    if jsonb_typeof(settings) is distinct from 'object' or depth >= 16 then
        raise exception 'Invalid style, layout or background settings' using errcode = '22023';
    end if;
    for setting in select key, value from jsonb_each(settings) loop
        if setting.key in ('__proto__', 'constructor', 'prototype')
            or jsonb_typeof(setting.value) = 'array'
            or (setting.key = 'mediaId' and setting.value <> 'null'::jsonb and (
                jsonb_typeof(setting.value) <> 'string' or (setting.value #>> '{}') !~*
                    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            )) then
            raise exception 'Invalid settings key, value or media reference' using errcode = '22023';
        end if;
        case jsonb_typeof(setting.value)
            when 'object' then
                perform portfolio_private.validate_document_settings(setting.value, depth + 1);
            when 'number' then
                -- JSON numbers must fit the JavaScript Number type used by the renderer.
                begin
                    if abs(setting.value::numeric) > 1 then perform setting.value::double precision; end if;
                exception when numeric_value_out_of_range then
                    raise exception 'Invalid numeric setting' using errcode = '22023';
                end;
            else null;
        end case;
    end loop;
end;
$$;

create function portfolio_private.validate_website_document(p_document jsonb)
returns void language plpgsql set search_path = ''
as $$
declare
    site jsonb := p_document -> 'site';
    page jsonb;
    entry jsonb;
    element record;
    properties jsonb;
    property text;
    slug text;
begin
    if jsonb_typeof(p_document) is distinct from 'object'
        or (p_document -> 'schemaVersion') is distinct from '1'::jsonb
        or jsonb_typeof(site) is distinct from 'object'
        or jsonb_typeof(site -> 'pages') is distinct from 'array'
        or jsonb_typeof(site -> 'navigation') is distinct from 'array' then
        raise exception 'Invalid website document or schema version' using errcode = '22023';
    end if;

    for page in select value from jsonb_array_elements(site -> 'pages') loop
        slug := page ->> 'slug';
        if jsonb_typeof(page) is distinct from 'object'
            or not portfolio_private.document_id_valid(page -> 'id')
            or jsonb_typeof(page -> 'title') is distinct from 'string'
            or not portfolio_private.document_nonblank(page ->> 'title')
            or jsonb_typeof(page -> 'slug') is distinct from 'string'
            or (case when page -> 'id' = '"home"'::jsonb then slug <> ''
                else slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(slug) > 64 or slug in ('dev', 'assets') end)
            or (page ? 'description' and jsonb_typeof(page -> 'description') <> 'string')
            or jsonb_typeof(page -> 'blocks') is distinct from 'array' then
            raise exception 'Invalid page structure, title or slug' using errcode = '22023';
        end if;
        if page ? 'background' then
            perform portfolio_private.validate_document_settings(page -> 'background');
        end if;
    end loop;

    if not exists (select 1 from jsonb_array_elements(site -> 'pages') p where p -> 'id' = '"home"'::jsonb) then
        raise exception 'The website must include its homepage' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(site -> 'pages') p group by p -> 'id' having count(*) > 1)
        or exists (select 1 from jsonb_array_elements(site -> 'pages') p group by p -> 'slug' having count(*) > 1) then
        raise exception 'Page IDs and slugs must be unique' using errcode = '22023';
    end if;

    for entry in select value from jsonb_array_elements(site -> 'navigation') loop
        if jsonb_typeof(entry) is distinct from 'object'
            or not portfolio_private.document_id_valid(entry -> 'id')
            or (entry ? 'label' and jsonb_typeof(entry -> 'label') <> 'string')
            or (entry ? 'hidden' and jsonb_typeof(entry -> 'hidden') <> 'boolean')
            or (case when entry ->> 'pageId' is null then jsonb_typeof(entry -> 'href') is distinct from 'string'
                else not exists (
                    select 1 from jsonb_array_elements(site -> 'pages') p where p -> 'id' = entry -> 'pageId'
                ) end) then
            raise exception 'Invalid navigation structure or destination' using errcode = '22023';
        end if;
    end loop;
    if exists (select 1 from jsonb_array_elements(site -> 'navigation') n group by n -> 'id' having count(*) > 1) then
        raise exception 'Navigation IDs must be unique' using errcode = '22023';
    end if;

    -- Traverse lists so an explicitly empty child list is still subject to the depth bound.
    for element in
        with recursive lists(blocks, depth) as (
            select p -> 'blocks', 0 from jsonb_array_elements(site -> 'pages') p
            union all
            select b -> 'children', l.depth + 1
            from lists l cross join lateral jsonb_array_elements(l.blocks) b
            where l.depth < 99 and jsonb_typeof(b -> 'children') = 'array'
        ), elements as (
            select b as block, l.depth
            from lists l cross join lateral jsonb_array_elements(l.blocks) b
        )
        select block, depth, count(*) over (partition by block -> 'id') > 1 as repeated_id
        from elements
    loop
        if jsonb_typeof(element.block) is distinct from 'object'
            or not portfolio_private.document_id_valid(element.block -> 'id')
            or element.repeated_id then
            raise exception 'Element IDs must be valid and unique across the website' using errcode = '22023';
        end if;
        if jsonb_typeof(element.block -> 'type') is distinct from 'string'
            or element.block ->> 'type' not in ('heading','paragraph','image','button','divider','spacer','section','container','row','column','grid')
            or jsonb_typeof(element.block -> 'content') is distinct from 'string'
            or (element.block ? 'children' and (
                element.block ->> 'type' not in ('section','container','row','column','grid')
                or jsonb_typeof(element.block -> 'children') <> 'array' or element.depth >= 99
            )) then
            raise exception 'Invalid element type, content or child list' using errcode = '22023';
        end if;
        if element.block ? 'properties' then
            properties := element.block -> 'properties';
            perform portfolio_private.validate_document_settings(properties);
            foreach property in array array['style','layout','animation','responsive','background'] loop
                if properties ? property and jsonb_typeof(properties -> property) <> 'object' then
                    raise exception 'Invalid element settings object' using errcode = '22023';
                end if;
            end loop;
            foreach property in array array['src','href','icon','profileStyle'] loop
                if properties ? property and jsonb_typeof(properties -> property) <> 'string' then
                    raise exception 'Invalid element property' using errcode = '22023';
                end if;
            end loop;
        end if;
    end loop;
end;
$$;

create function portfolio_private.check_website_document_write()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
    perform portfolio_private.validate_website_document(new.document);
    return new;
end;
$$;

revoke all on function portfolio_private.document_nonblank(text), portfolio_private.document_id_valid(jsonb),
    portfolio_private.validate_document_settings(jsonb, integer), portfolio_private.validate_website_document(jsonb),
    portfolio_private.check_website_document_write() from public, anon, authenticated;

-- The existing AFTER triggers check media availability under the shared deletion lock
-- and maintain references. Any failure rolls back the document and its revision together.
create trigger validate_draft_document before insert or update of document on public.website_drafts
for each row execute function portfolio_private.check_website_document_write();
create trigger validate_published_document before insert or update of document on public.website_versions
for each row execute function portfolio_private.check_website_document_write();

create function public.restore_website_draft(p_version bigint, p_revision bigint)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
    snapshot jsonb;
begin
    if not public.is_website_owner() then
        raise exception 'Owner access required' using errcode = '42501';
    end if;
    select document into snapshot from public.website_versions
      where site_key = 'portfolio' and version = p_version;
    if not found then
        raise exception 'Published website version not found' using errcode = '22023';
    end if;
    -- Reuse the owner and revision checks, validation triggers and media reference updates.
    return public.save_website_draft(snapshot, p_revision);
end;
$$;

revoke all on function public.restore_website_draft(bigint, bigint) from public, anon;
grant execute on function public.restore_website_draft(bigint, bigint) to authenticated;

