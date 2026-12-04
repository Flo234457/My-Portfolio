begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

select ok(not has_function_privilege('anon', 'public.claim_owner_turnstile_token(text)', 'EXECUTE'),
    'anonymous callers cannot claim tokens');
select ok(not has_function_privilege('authenticated', 'public.claim_owner_turnstile_token(text)', 'EXECUTE'),
    'authenticated clients cannot claim tokens');

set local role service_role;
select is(public.claim_owner_turnstile_token(repeat('a', 64)), true, 'the Edge Function can claim a new token digest');
select is(public.claim_owner_turnstile_token(repeat('a', 64)), false, 'the same digest cannot be claimed again');
reset role;

update portfolio_private.turnstile_redemptions set expires_at = now() - interval '1 minute';
set local role service_role;
select is(public.claim_owner_turnstile_token(repeat('b', 64)), true, 'a new token can be claimed after expiration cleanup');
reset role;

select * from finish();
rollback;
