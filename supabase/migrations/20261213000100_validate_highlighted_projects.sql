-- Add Highlighted Projects without changing schemaVersion or invalidating old documents.
create or replace function portfolio_private.validate_website_document(p_document jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    site jsonb := p_document -> 'site';
    page jsonb;
    entry jsonb;
    element record;
    properties jsonb;
    project jsonb;
    photo jsonb;
    property text;
begin
    if jsonb_typeof(p_document) is distinct from 'object' or (p_document -> 'schemaVersion') is distinct from '1'::jsonb
        or jsonb_typeof(site) is distinct from 'object' or jsonb_typeof(site -> 'pages') is distinct from 'array'
        or jsonb_typeof(site -> 'navigation') is distinct from 'array' then
        raise exception 'Invalid website document or schema version' using errcode = '22023';
    end if;
    for page in select value from jsonb_array_elements(site -> 'pages') loop
        if jsonb_typeof(page) is distinct from 'object' or not portfolio_private.document_id_valid(page -> 'id')
            or jsonb_typeof(page -> 'title') is distinct from 'string' or not portfolio_private.document_nonblank(page ->> 'title')
            or jsonb_typeof(page -> 'slug') is distinct from 'string'
            or (case when page -> 'id' = '"home"'::jsonb then page ->> 'slug' <> '' else (page ->> 'slug') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(page ->> 'slug') > 64 or page ->> 'slug' in ('dev', 'assets') end)
            or (page ? 'description' and jsonb_typeof(page -> 'description') <> 'string') or jsonb_typeof(page -> 'blocks') is distinct from 'array' then
            raise exception 'Invalid page structure, title or slug' using errcode = '22023';
        end if;
        if page ? 'background' then perform portfolio_private.validate_document_settings(page -> 'background'); end if;
    end loop;
    if not exists (select 1 from jsonb_array_elements(site -> 'pages') p where p -> 'id' = '"home"'::jsonb)
        or exists (select 1 from jsonb_array_elements(site -> 'pages') p group by p -> 'id' having count(*) > 1)
        or exists (select 1 from jsonb_array_elements(site -> 'pages') p group by p -> 'slug' having count(*) > 1) then
        raise exception 'Invalid or missing homepage' using errcode = '22023';
    end if;
    for entry in select value from jsonb_array_elements(site -> 'navigation') loop
        if jsonb_typeof(entry) is distinct from 'object' or not portfolio_private.document_id_valid(entry -> 'id')
            or (entry ? 'label' and jsonb_typeof(entry -> 'label') <> 'string')
            or (case when entry ->> 'pageId' is null then jsonb_typeof(entry -> 'href') is distinct from 'string'
                else not exists (select 1 from jsonb_array_elements(site -> 'pages') p where p -> 'id' = entry -> 'pageId') end) then
            raise exception 'Invalid navigation structure or destination' using errcode = '22023';
        end if;
    end loop;
    for element in
        with recursive lists(blocks, depth) as (
            select p -> 'blocks', 0 from jsonb_array_elements(site -> 'pages') p
            union all select b -> 'children', l.depth + 1 from lists l cross join lateral jsonb_array_elements(l.blocks) b
                where l.depth < 99 and jsonb_typeof(b -> 'children') = 'array'
        ), elements as (select b as block, l.depth from lists l cross join lateral jsonb_array_elements(l.blocks) b)
        select block, depth, count(*) over (partition by block -> 'id') > 1 as repeated_id from elements loop
        if jsonb_typeof(element.block) is distinct from 'object' or not portfolio_private.document_id_valid(element.block -> 'id') or element.repeated_id
            or element.block ->> 'type' not in ('heading','paragraph','image','button','divider','spacer','skills','highlighted-projects','section','container','row','column','grid')
            or jsonb_typeof(element.block -> 'content') is distinct from 'string'
            or (element.block ? 'children' and (element.block ->> 'type' not in ('section','container','row','column','grid') or jsonb_typeof(element.block -> 'children') <> 'array' or element.depth >= 99)) then
            raise exception 'Invalid element type, content or child list' using errcode = '22023';
        end if;
        if element.block ? 'properties' then
            properties := element.block -> 'properties';
            if element.block ->> 'type' = 'highlighted-projects' then
                if jsonb_typeof(properties -> 'projects') is distinct from 'array' then raise exception 'Invalid Highlighted Projects settings' using errcode = '22023'; end if;
                for project in select value from jsonb_array_elements(properties -> 'projects') loop
                    if jsonb_typeof(project) is distinct from 'object' or jsonb_typeof(project -> 'id') is distinct from 'string'
                        or not portfolio_private.document_nonblank(project ->> 'id') or jsonb_typeof(project -> 'technicalTitle') is distinct from 'string'
                        or jsonb_typeof(project -> 'name') is distinct from 'string' or not portfolio_private.document_nonblank(project ->> 'name')
                        or jsonb_typeof(project -> 'tags') is distinct from 'array' or jsonb_typeof(project -> 'overview') is distinct from 'string'
                        or jsonb_typeof(project -> 'whatIBuilt') is distinct from 'string' or jsonb_typeof(project -> 'gallery') is distinct from 'array' then
                        raise exception 'Invalid Highlighted Projects settings' using errcode = '22023';
                    end if;
                    for photo in select value from jsonb_array_elements(project -> 'gallery') loop
                        if jsonb_typeof(photo) is distinct from 'object' or jsonb_typeof(photo -> 'mediaId') is distinct from 'string'
                            or not portfolio_private.document_nonblank(photo ->> 'mediaId') or jsonb_typeof(photo -> 'alt') is distinct from 'string'
                            or jsonb_typeof(photo -> 'caption') is distinct from 'string' then
                            raise exception 'Invalid Highlighted Projects gallery' using errcode = '22023';
                        end if;
                    end loop;
                end loop;
                properties := properties - 'projects';
            end if;
            perform portfolio_private.validate_document_settings(properties);
            foreach property in array array['style','layout','animation','responsive','background'] loop
                if properties ? property and jsonb_typeof(properties -> property) <> 'object' then raise exception 'Invalid element settings object' using errcode = '22023'; end if;
            end loop;
        end if;
    end loop;
end;
$$;

revoke all on function portfolio_private.validate_website_document(jsonb) from public, anon, authenticated;

-- Give existing installations the new section in the private draft only. Publishing remains explicit.
update public.website_drafts
set document = jsonb_set(document, '{site,pages}', (
    select jsonb_agg((case when page ->> 'id' = 'home' and not exists (
        select 1 from jsonb_array_elements(page -> 'blocks') block where block ->> 'type' = 'highlighted-projects'
    ) then jsonb_set(page, '{blocks}', (page -> 'blocks') || jsonb_build_array(jsonb_build_object(
        'id', 'highlighted-projects', 'type', 'highlighted-projects', 'content', 'Highlighted Projects',
        'properties', jsonb_build_object('projects', jsonb_build_array(
            jsonb_build_object('id','dagba','technicalTitle','Automated Plant Care','name','Dagba','tags',jsonb_build_array('Arduino','C++','HTML'),
                'overview','An automated plant-care system designed to help new growers look after their plants. An Arduino microcontroller runs the sensing and control logic in C++, and an HTML interface displays information.',
                'whatIBuilt','I built the sensing and control flow around an Arduino microcontroller, then connected it to an HTML interface that makes the plant data easier to understand.','gallery','[]'::jsonb),
            jsonb_build_object('id','whistleblower','technicalTitle','GBV Support App','name','Whistleblower','tags',jsonb_build_array('Thunkable','Block coding'),
                'overview','An app designed to support women experiencing or at risk of gender-based violence. Built in Thunkable using block-based programming.',
                'whatIBuilt','I designed the app flow and implemented the experience in Thunkable using block-based programming.','gallery','[]'::jsonb),
            jsonb_build_object('id','bookmarks','technicalTitle','Online Bookshelf','name','BookMarks','tags',jsonb_build_array('Astro','YAML','Supabase','AWS'),
                'overview','An online bookshelf built with Astro and YAML configuration. It uses Supabase for authentication and data storage and is deployed on AWS.',
                'whatIBuilt','I built the Astro site, structured its content with YAML, connected authentication and storage through Supabase, and deployed it to AWS.','gallery','[]'::jsonb),
            jsonb_build_object('id','portfolio-cms','technicalTitle','Portfolio CMS','name','Personal Portfolio','tags',jsonb_build_array('React','Supabase'),
                'overview','A custom React CMS for my portfolio. Its private Dev Mode lets me edit and publish site content, with Supabase storing the portfolio data.',
                'whatIBuilt','I built the React editing experience, the draft and publish workflow, and the Supabase-backed content and media storage.','gallery','[]'::jsonb)
        ))
    )), else page end) order by ordinal)
    from jsonb_array_elements(document #> '{site,pages}') with ordinality as pages(page, ordinal)
), false)
where site_key = 'portfolio'
  and exists (select 1 from jsonb_array_elements(document #> '{site,pages}') page where page ->> 'id' = 'home');
