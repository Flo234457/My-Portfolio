begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

insert into auth.users (id, email, email_confirmed_at)
values ('10000000-0000-4000-8000-000000000001', 'owner@example.test', now()),
       ('10000000-0000-4000-8000-000000000002', 'visitor@example.test', now());
insert into auth.sessions (id, user_id, created_at, updated_at)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', now(), now());
update public.website_drafts set owner_id = '10000000-0000-4000-8000-000000000001' where site_key = 'portfolio';

select ok((select relrowsecurity from pg_class where oid = 'public.website_drafts'::regclass), 'RLS on drafts');
select ok((select relrowsecurity from pg_class where oid = 'public.website_versions'::regclass), 'RLS on published versions');
select ok(not has_table_privilege('anon', 'public.website_drafts', 'SELECT,INSERT,UPDATE,DELETE'), 'anon has no draft access');
select ok(not has_table_privilege('authenticated', 'public.website_drafts', 'INSERT,UPDATE,DELETE'), 'signed-in clients cannot write drafts directly');
select ok(not has_table_privilege('anon', 'public.website_versions', 'INSERT,UPDATE,DELETE'), 'anon cannot write versions');
select ok(not has_table_privilege('authenticated', 'public.website_versions', 'INSERT,UPDATE,DELETE'), 'signed-in clients cannot write versions');

set local role anon;
select is((select count(*) from public.website_versions where site_key = 'portfolio'), 1::bigint, 'anon can read the seeded publication');
select throws_ok('select * from public.website_drafts', '42501', null, 'anon is denied draft reads');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","session_id":"20000000-0000-4000-8000-000000000002"}';
select is((select count(*) from public.website_drafts), 0::bigint, 'a signed-in non-owner cannot read drafts');
select throws_ok('select public.publish_website_draft(0)', '42501', 'Owner access required', 'a non-owner cannot publish');
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000001"}';
select is((select count(*) from public.website_drafts), 0::bigint, 'an owner session must have completed the Edge flow');
reset role;

select public.authorize_owner_session('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
set local role authenticated;
select is((select count(*) from public.website_drafts), 1::bigint, 'the authorised owner can read the draft');
select is(public.save_website_draft((select document from public.website_drafts), 0), 1::bigint, 'owner save advances the revision');
select throws_ok('select public.publish_website_draft(0)', '40001', 'Draft revision conflict', 'stale drafts cannot be published');
select is(public.publish_website_draft(1), 2::bigint, 'owner can publish the current revision');
select public.revoke_owner_session();
select ok(not public.is_website_owner(), 'revocation removes owner access immediately');
select throws_ok('select public.publish_website_draft(1)', '42501', 'Owner access required', 'a revoked session cannot publish');
reset role;

select * from finish();
rollback;
