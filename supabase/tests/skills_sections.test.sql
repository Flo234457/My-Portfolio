begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id, email, email_confirmed_at)
values ('10000000-0000-4000-8000-000000000001', 'owner@example.test', now());
insert into auth.sessions (id, user_id, created_at, updated_at)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', now(), now());
update public.website_drafts set owner_id = '10000000-0000-4000-8000-000000000001' where site_key = 'portfolio';

select set_config('portfolio.test_skills_block', $block$
{
    "id": "test-skills",
    "type": "skills",
    "content": "Skills",
    "properties": {
        "skills": {
            "subtitle": "Current toolkit",
            "layout": "grid",
            "appearance": {"columns": 3, "card": "#abcdef", "grouped": false},
            "categories": [{
                "id": "frontend",
                "name": "Frontend",
                "icon": "code",
                "description": "",
                "hidden": false,
                "skills": [{
                    "id": "react",
                    "name": "React",
                    "icon": "react",
                    "description": "",
                    "href": "https://react.dev/",
                    "hidden": false,
                    "projectIds": ["home", 2]
                }]
            }]
        }
    }
}
$block$, true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000001"}';
select throws_ok($$select public.save_website_draft('{}', 0)$$,
    '42501', 'Owner access required', 'Skills writes require an authorised owner session');
reset role;

select public.authorize_owner_session('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
set local role authenticated;
select is(public.save_website_draft((select document from public.website_drafts), 0), 1::bigint,
    'documents from before Skills Sections remain valid');
select is(public.save_website_draft((
    select jsonb_set(document, '{site,pages,0,blocks}', jsonb_build_array(current_setting('portfolio.test_skills_block')::jsonb))
    from public.website_drafts
), 1), 2::bigint, 'owner can save a Skills Section');

select throws_ok($$select public.save_website_draft(jsonb_set(document,
    '{site,pages,0,blocks,0,properties,skills,appearance,columns}', '0'), 2) from public.website_drafts$$,
    '22023', 'Invalid Skills Section settings', 'invalid appearance settings are rejected');
select throws_ok($$select public.save_website_draft(jsonb_set(document,
    '{site,pages,0,blocks,0,properties,skills,categories,0,skills,0,id}', '"frontend"'), 2) from public.website_drafts$$,
    '22023', 'Invalid Skills Section settings', 'duplicate category and skill IDs are rejected');
select is((select revision from public.website_drafts), 2::bigint, 'failed writes leave the draft revision unchanged');
select is(public.publish_website_draft(2), 2::bigint, 'owner can publish the saved Skills Section');
reset role;

set local role anon;
select is((select document #> '{site,pages,0,blocks,0}' from public.website_versions where version = 2),
    current_setting('portfolio.test_skills_block')::jsonb, 'anonymous readers receive the published skills document');
reset role;
select * from finish();
rollback;
