begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);

insert into auth.users (id, email, email_confirmed_at)
values ('10000000-0000-4000-8000-000000000001', 'owner@example.test', now());
insert into auth.sessions (id, user_id, created_at, updated_at)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', now(), now());
update public.website_drafts set owner_id = '10000000-0000-4000-8000-000000000001' where site_key = 'portfolio';

-- Simulate rows retained from before the validation migration.
alter table public.website_drafts disable trigger validate_draft_document;
update public.website_drafts set document = jsonb_set(document, '{site,pages}', '[]');
alter table public.website_drafts enable trigger validate_draft_document;
alter table public.website_versions disable trigger validate_published_document;
insert into public.website_versions (site_key, version, document)
select site_key, 2, document from public.website_drafts;
alter table public.website_versions enable trigger validate_published_document;

set local role anon;
select throws_ok('select public.restore_website_draft(1, 0)', '42501', null, 'anonymous recovery is denied');
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000001"}';
select throws_ok('select public.restore_website_draft(1, 0)', '42501', 'Owner access required', 'an unapproved owner session cannot restore');
reset role;
select public.authorize_owner_session('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
set local role authenticated;

select throws_ok('select public.publish_website_draft(0)', '22023', null, 'a legacy invalid draft cannot be published');
select throws_ok('select public.restore_website_draft(2, 0)', '22023', null, 'an invalid historical snapshot cannot be restored');
select throws_ok('select public.restore_website_draft(999, 0)', '22023', null, 'an unknown version cannot be restored');
select throws_ok('select public.restore_website_draft(1, 1)', '40001', 'Draft revision conflict', 'restore rejects a stale expected revision');
select is((select revision from public.website_drafts), 0::bigint, 'failures leave the draft revision unchanged');
select is(public.restore_website_draft(1, 0), 1::bigint, 'owner can restore a valid published version');
select is((select document from public.website_drafts), (select document from public.website_versions where version = 1), 'restore copies the selected snapshot');
select is((select count(*) from public.website_versions), 2::bigint, 'restore leaves all publications intact');

select throws_ok($$select public.save_website_draft('{"schemaVersion":1,"site":{"pages":[],"navigation":[]}}', 1)$$,
    '22023', null, 'direct save rejects a missing Home');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,0,title}', 'null'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects a malformed page');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,1,slug}', '"dev"'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects reserved slugs');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,navigation}', '[{"id":1,"pageId":"missing"}]'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects navigation references to missing pages');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,0,blocks}', '[{"id":"a","type":"unknown","content":""}]'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects unsupported elements');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,0,blocks}', '[{"id":"a","type":"section","content":"","children":[{"id":"a","type":"heading","content":"Test"}]}]'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects duplicate nested identifiers');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,0,blocks}', '[{"id":"a","type":"heading","content":"","properties":{"style":{"color":[]}}}]'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects malformed styles');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,0,background}', '{"mediaId":"bad"}'), 1) from public.website_drafts$$,
    '22023', null, 'direct save rejects malformed media identifiers');
select throws_ok($$select public.save_website_draft(jsonb_set(document, '{site,pages,0,background}', '{"mediaId":"30000000-0000-4000-8000-000000000001"}'), 1) from public.website_drafts$$,
    '23503', null, 'direct save rejects unavailable media');
select is((select revision from public.website_drafts), 1::bigint, 'failed writes including media failures do not advance the revision');

reset role;
select * from finish();
rollback;
