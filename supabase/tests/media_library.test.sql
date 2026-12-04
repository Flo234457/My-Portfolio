begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into auth.users (id, email, email_confirmed_at)
values ('10000000-0000-4000-8000-000000000001', 'owner@example.test', now()),
       ('10000000-0000-4000-8000-000000000002', 'visitor@example.test', now());
insert into auth.sessions (id, user_id, created_at, updated_at)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', now(), now());
update public.website_drafts set owner_id = '10000000-0000-4000-8000-000000000001' where site_key = 'portfolio';
select public.authorize_owner_session('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
select ok((select not public and file_size_limit = 10000000 from storage.buckets where id = 'portfolio-media'), 'media bucket is private and limited to 10 MB');

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","session_id":"20000000-0000-4000-8000-000000000001"}';
select throws_ok($$select public.create_media_asset('forbidden','image/png',50)$$, '42501', 'Owner access required', 'non-owner cannot create media');
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000001"}';
select set_config('portfolio.test_asset', public.create_media_asset('draft','image/png',50)::text, true);
set local storage.operation = 'storage.object.sign_upload_url';
select throws_ok($$insert into storage.objects (bucket_id, name) values ('portfolio-media', current_setting('portfolio.test_asset'))$$,
    '42501', null, 'signed upload creation is denied');
set local storage.operation = 'storage.object.upload';
insert into storage.objects (bucket_id, name, metadata)
values ('portfolio-media', current_setting('portfolio.test_asset'), '{"mimetype":"image/png","size":50}');
select public.complete_media_upload(current_setting('portfolio.test_asset')::uuid);
select is((select status from public.media_assets), 'ready', 'owner can complete an upload');
select public.save_website_draft(
    jsonb_set(document, '{site,pages,0,background}', jsonb_build_object('type', 'image', 'mediaId', current_setting('portfolio.test_asset'))),
    revision
) from public.website_drafts where site_key = 'portfolio';
select throws_ok($$select public.begin_media_delete(current_setting('portfolio.test_asset')::uuid)$$,
    '23503', 'This asset is used by a saved draft or published version', 'cannot delete a draft asset');

set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'portfolio-media'), 0::bigint, 'draft assets are invisible to visitors');
set local role authenticated;
select public.publish_website_draft(1);
select public.save_website_draft(document #- '{site,pages,0,background}', revision)
    from public.website_drafts where site_key = 'portfolio';
select throws_ok($$select public.begin_media_delete(current_setting('portfolio.test_asset')::uuid)$$,
    '23503', 'This asset is used by a saved draft or published version', 'published reference still protects the asset after draft removal');

set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'portfolio-media'), 1::bigint, 'published asset is publicly readable');
set local role authenticated;
select set_config('portfolio.spare_asset', public.create_media_asset('spare','image/gif',30)::text, true);
insert into storage.objects (bucket_id, name, metadata)
values ('portfolio-media', current_setting('portfolio.spare_asset'), '{"mimetype":"image/gif","size":30}');
select public.complete_media_upload(current_setting('portfolio.spare_asset')::uuid);
delete from storage.objects where name = current_setting('portfolio.spare_asset');
select is((select count(*) from storage.objects where name = current_setting('portfolio.spare_asset')), 1::bigint, 'direct deletion is denied before reservation');
select public.begin_media_delete(current_setting('portfolio.spare_asset')::uuid);
select throws_ok(
    $$select public.save_website_draft(jsonb_set(document, '{site,pages,0,background}', jsonb_build_object('type','gif','mediaId',current_setting('portfolio.spare_asset'))), revision)
      from public.website_drafts$$,
    '23503', 'This website references a media asset that is unavailable', 'a reserved deletion cannot gain a new reference');
delete from storage.objects where name = current_setting('portfolio.spare_asset');
select public.finish_media_delete(current_setting('portfolio.spare_asset')::uuid);
select is((select count(*) from public.media_assets), 1::bigint, 'unreferenced asset can be removed');
reset role;

select * from finish();
rollback;
