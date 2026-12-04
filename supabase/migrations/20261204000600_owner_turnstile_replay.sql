create table portfolio_private.turnstile_redemptions (
    token_digest text primary key check (token_digest ~ '^[0-9a-f]{64}$'),
    expires_at timestamptz not null
);
create index turnstile_redemptions_expiry on portfolio_private.turnstile_redemptions (expires_at);
alter table portfolio_private.turnstile_redemptions enable row level security;

-- Siteverify's replay detection is eventually consistent across Cloudflare locations.
-- Claim the token once across every Edge Function instance before reserving a send.
create function public.claim_owner_turnstile_token(p_digest text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
    delete from portfolio_private.turnstile_redemptions where expires_at <= clock_timestamp();
    insert into portfolio_private.turnstile_redemptions (token_digest, expires_at)
    values (p_digest, clock_timestamp() + interval '10 minutes')
    on conflict (token_digest) do nothing;
    return found;
end;
$$;

revoke all on function public.claim_owner_turnstile_token(text) from public, anon, authenticated;
grant execute on function public.claim_owner_turnstile_token(text) to service_role;
