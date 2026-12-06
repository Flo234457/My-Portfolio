-- Keep the Skills Section settings in sync with src/data/skills.js.
create function portfolio_private.skills_settings_valid(settings jsonb)
returns boolean language plpgsql set search_path = ''
as $$
declare
    category jsonb;
    skill jsonb;
    setting record;
    ids text[] := array[]::text[];
    minimum integer;
    maximum integer;
    amount numeric;
begin
    if jsonb_typeof(settings) is distinct from 'object'
        or jsonb_typeof(settings -> 'layout') is distinct from 'string'
        or settings ->> 'layout' not in ('cards', 'grid', 'inventory')
        or jsonb_typeof(settings -> 'subtitle') is distinct from 'string'
        or jsonb_typeof(settings -> 'appearance') is distinct from 'object'
        or jsonb_typeof(settings -> 'categories') is distinct from 'array'
        or settings - array['layout', 'subtitle', 'appearance', 'categories'] <> '{}'::jsonb then
        return false;
    end if;

    for setting in select key, value from jsonb_each(settings -> 'appearance') loop
        case
            when setting.key in ('background', 'card', 'text', 'accent', 'border') then
                if jsonb_typeof(setting.value) <> 'string' or (setting.value #>> '{}') !~* '^#[0-9a-f]{6}$' then
                    return false;
                end if;
            when setting.key in ('grouped', 'hover', 'showNames', 'showIcons') then
                if jsonb_typeof(setting.value) <> 'boolean' then return false; end if;
            else
                case setting.key
                    when 'borderWidth' then minimum := 0; maximum := 12;
                    when 'radius' then minimum := 0; maximum := 64;
                    when 'fontSize' then minimum := 12; maximum := 32;
                    when 'iconSize' then minimum := 12; maximum := 80;
                    when 'columns' then minimum := 1; maximum := 8;
                    when 'padding' then minimum := 0; maximum := 64;
                    when 'gap' then minimum := 0; maximum := 48;
                    else return false;
                end case;
                if jsonb_typeof(setting.value) <> 'number' then return false; end if;
                amount := setting.value::numeric;
                if amount <> trunc(amount) or amount not between minimum and maximum then return false; end if;
        end case;
    end loop;

    for category in select value from jsonb_array_elements(settings -> 'categories') loop
        if jsonb_typeof(category) <> 'object'
            or jsonb_typeof(category -> 'id') is distinct from 'string'
            or not portfolio_private.document_nonblank(category ->> 'id')
            or category ->> 'id' = any(ids)
            or jsonb_typeof(category -> 'name') is distinct from 'string'
            or jsonb_typeof(category -> 'icon') is distinct from 'string'
            or jsonb_typeof(category -> 'description') is distinct from 'string'
            or jsonb_typeof(category -> 'hidden') is distinct from 'boolean'
            or jsonb_typeof(category -> 'skills') is distinct from 'array'
            or category - array['id', 'name', 'icon', 'description', 'hidden', 'skills'] <> '{}'::jsonb then
            return false;
        end if;
        ids := array_append(ids, category ->> 'id');

        for skill in select value from jsonb_array_elements(category -> 'skills') loop
            if jsonb_typeof(skill) <> 'object'
                or jsonb_typeof(skill -> 'id') is distinct from 'string'
                or not portfolio_private.document_nonblank(skill ->> 'id')
                or skill ->> 'id' = any(ids)
                or jsonb_typeof(skill -> 'name') is distinct from 'string'
                or jsonb_typeof(skill -> 'icon') is distinct from 'string'
                or jsonb_typeof(skill -> 'description') is distinct from 'string'
                or jsonb_typeof(skill -> 'href') is distinct from 'string'
                or jsonb_typeof(skill -> 'hidden') is distinct from 'boolean'
                or jsonb_typeof(skill -> 'projectIds') is distinct from 'array'
                or skill - array['id', 'name', 'icon', 'description', 'href', 'hidden', 'projectIds'] <> '{}'::jsonb then
                return false;
            end if;
            ids := array_append(ids, skill ->> 'id');

            if exists (
                select project.id from jsonb_array_elements(skill -> 'projectIds') as project(id)
                group by project.id
                having count(*) > 1 or not portfolio_private.document_id_valid(project.id)
            ) then return false; end if;
        end loop;
    end loop;
    return true;
end;
$$;

revoke all on function portfolio_private.skills_settings_valid(jsonb) from public, anon, authenticated;

-- Preserve the existing draft and published document triggers and their permissions.
create or replace function portfolio_private.validate_website_document(p_document jsonb)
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
            or element.block ->> 'type' not in ('heading','paragraph','image','button','divider','spacer','skills','section','container','row','column','grid')
            or jsonb_typeof(element.block -> 'content') is distinct from 'string'
            or (element.block ? 'children' and (
                element.block ->> 'type' not in ('section','container','row','column','grid')
                or jsonb_typeof(element.block -> 'children') <> 'array' or element.depth >= 99
            )) then
            raise exception 'Invalid element type, content or child list' using errcode = '22023';
        end if;
        properties := element.block -> 'properties';
        if element.block ->> 'type' = 'skills' then
            if jsonb_typeof(properties) is distinct from 'object'
                or not portfolio_private.skills_settings_valid(properties -> 'skills') then
                raise exception 'Invalid Skills Section settings' using errcode = '22023';
            end if;
            properties := properties - 'skills';
        end if;
        if element.block ? 'properties' then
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
