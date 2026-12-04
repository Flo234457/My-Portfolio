begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users (id, email, email_confirmed_at)
values ('10000000-0000-4000-8000-000000000001', 'owner@example.test', now());
update public.website_drafts set owner_id = '10000000-0000-4000-8000-000000000001' where site_key = 'portfolio';

select is(public.reserve_owner_otp('ip-a', '10000000-0000-4000-8000-000000000001', 'owner@example.test'), 0, 'first request is admitted');
select ok(public.reserve_owner_otp('ip-b', '10000000-0000-4000-8000-000000000001', 'owner@example.test') between 59 and 60, 'cooldown is shared across IPs');
truncate portfolio_private.otp_requests;
insert into portfolio_private.otp_requests select clock_timestamp() - n * interval '62 seconds', 'ip-a' from generate_series(1, 3) n;
select ok(public.reserve_owner_otp('ip-a', '10000000-0000-4000-8000-000000000001', 'owner@example.test') > 60, 'the fourth request from one IP is blocked');
select is(public.reserve_owner_otp('ip-b', '10000000-0000-4000-8000-000000000001', 'owner@example.test'), 0, 'another IP has its own five-minute quota');
truncate portfolio_private.otp_requests;
insert into portfolio_private.otp_requests select clock_timestamp() - n * interval '62 seconds', 'ip-' || n from generate_series(1, 10) n;
select ok(public.reserve_owner_otp('new-ip', '10000000-0000-4000-8000-000000000001', 'owner@example.test') > 60, 'the eleventh request in an hour is blocked globally');
select throws_ok('select public.block_auth_email(''{}''::jsonb)', 'P0001', 'Authentication email delivery is reserved for the owner sign-in endpoint', 'direct Auth email hook fails closed');
select public.store_owner_otp('30000000-0000-4000-8000-000000000001', 'expected', 'token');
select is(public.consume_owner_otp('30000000-0000-4000-8000-000000000001', 'wrong'), null::text, 'wrong code is rejected');
select is(public.consume_owner_otp('30000000-0000-4000-8000-000000000001', 'expected'), 'token', 'matching code is consumed');
select is(public.consume_owner_otp('30000000-0000-4000-8000-000000000001', 'expected'), null::text, 'matching code cannot be replayed');
select ok(not has_function_privilege('anon', 'public.reserve_owner_otp(text,uuid,text)', 'EXECUTE'), 'anon cannot reserve quota directly');

select * from finish();
rollback;
