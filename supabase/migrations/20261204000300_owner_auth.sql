create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public, anon, authenticated;

create table portfolio_private.otp_requests (
    requested_at timestamptz not null,
    ip_hash text not null
);
create table portfolio_private.otp_challenges (
    id uuid primary key,
    code_digest text not null,
    token_hash text not null,
    expires_at timestamptz not null,
    attempts integer not null default 0
);
create table portfolio_private.owner_sessions (
    session_id uuid primary key references auth.sessions (id) on delete cascade,
    owner_id uuid not null references auth.users (id) on delete cascade
);
alter table portfolio_private.otp_requests enable row level security;
alter table portfolio_private.otp_challenges enable row level security;
alter table portfolio_private.owner_sessions enable row level security;

create function public.reserve_owner_otp(p_ip_hash text, p_owner_id uuid, p_owner_email text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
    requested timestamptz;
    latest timestamptz;
    oldest_ip timestamptz;
    oldest_global timestamptz;
    ip_count integer;
    total_count integer;
    wait_seconds integer;
begin
    perform pg_advisory_xact_lock(189318761, 1);
    requested := clock_timestamp();
    if not exists (
        select 1 from public.website_drafts d join auth.users u on u.id = d.owner_id
        where d.site_key = 'portfolio' and u.id = p_owner_id
          and lower(u.email) = lower(p_owner_email) and u.email_confirmed_at is not null
    ) then
        raise exception 'Owner account is not configured' using errcode = '42501';
    end if;

    delete from portfolio_private.otp_requests where requested_at <= requested - interval '1 hour';
    delete from portfolio_private.otp_challenges where expires_at <= requested;
    select count(*), min(requested_at), max(requested_at) into total_count, oldest_global, latest
      from portfolio_private.otp_requests;
    select count(*), min(requested_at) into ip_count, oldest_ip
      from portfolio_private.otp_requests
      where ip_hash = p_ip_hash and requested_at > requested - interval '5 minutes';

    wait_seconds := greatest(
        0,
        ceil(extract(epoch from latest + interval '60 seconds' - requested)),
        case when ip_count >= 3 then ceil(extract(epoch from oldest_ip + interval '5 minutes' - requested)) end,
        case when total_count >= 10 then ceil(extract(epoch from oldest_global + interval '1 hour' - requested)) end
    )::integer;
    if wait_seconds > 0 then return wait_seconds; end if;
    insert into portfolio_private.otp_requests values (requested, p_ip_hash);
    return 0;
end;
$$;

create function public.store_owner_otp(p_id uuid, p_digest text, p_token_hash text)
returns void
language sql security definer set search_path = ''
as $$
    insert into portfolio_private.otp_challenges (id, code_digest, token_hash, expires_at)
    values (p_id, p_digest, p_token_hash, clock_timestamp() + interval '5 minutes');
$$;

create function public.consume_owner_otp(p_id uuid, p_digest text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
    challenge portfolio_private.otp_challenges%rowtype;
begin
    select * into challenge from portfolio_private.otp_challenges
      where id = p_id and expires_at > clock_timestamp() for update;
    if not found or challenge.attempts >= 5 then return null; end if;
    if challenge.code_digest is distinct from p_digest then
        update portfolio_private.otp_challenges set attempts = attempts + 1 where id = p_id;
        return null;
    end if;
    delete from portfolio_private.otp_challenges where id = p_id;
    return challenge.token_hash;
end;
$$;

revoke all on function public.reserve_owner_otp(text, uuid, text),
    public.store_owner_otp(uuid, text, text), public.consume_owner_otp(uuid, text)
    from public, anon, authenticated;
grant execute on function public.reserve_owner_otp(text, uuid, text),
    public.store_owner_otp(uuid, text, text), public.consume_owner_otp(uuid, text)
    to service_role;

-- Enable this as the Send Email hook. Raising aborts the Auth request before it can send.
create function public.block_auth_email(event jsonb)
returns jsonb language plpgsql set search_path = ''
as $$
begin
    raise exception 'Authentication email delivery is reserved for the owner sign-in endpoint';
end;
$$;
revoke all on function public.block_auth_email(jsonb) from public, anon, authenticated;
grant execute on function public.block_auth_email(jsonb) to supabase_auth_admin;

alter table public.website_drafts add column revision bigint not null default 0;

create function public.authorize_owner_session(p_session_id uuid, p_owner_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
    insert into portfolio_private.owner_sessions (session_id, owner_id)
    select s.id, s.user_id from auth.sessions s
      join public.website_drafts d on d.owner_id = s.user_id and d.site_key = 'portfolio'
      where s.id = p_session_id and s.user_id = p_owner_id
    on conflict (session_id) do update set owner_id = excluded.owner_id;
    if not found then raise exception 'Owner session required' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.authorize_owner_session(uuid, uuid) from public, anon, authenticated;
grant execute on function public.authorize_owner_session(uuid, uuid) to service_role;

create function public.is_website_owner()
returns boolean language sql stable security definer set search_path = ''
as $$
    select exists (
        select 1 from public.website_drafts d
        join portfolio_private.owner_sessions s on s.owner_id = d.owner_id
        where d.site_key = 'portfolio' and s.owner_id = auth.uid()
          and s.session_id::text = (auth.jwt() ->> 'session_id')
    );
$$;
revoke all on function public.is_website_owner() from public, anon;
grant execute on function public.is_website_owner() to authenticated;

grant select on table public.website_drafts to authenticated;
create policy "Owner reads their draft" on public.website_drafts
for select to authenticated
using (site_key = 'portfolio' and owner_id = (select auth.uid()) and (select public.is_website_owner()));

create function public.revoke_owner_session()
returns void language sql security definer set search_path = ''
as $$
    delete from portfolio_private.owner_sessions
    where owner_id = auth.uid() and session_id::text = (auth.jwt() ->> 'session_id');
$$;
revoke all on function public.revoke_owner_session() from public, anon;
grant execute on function public.revoke_owner_session() to authenticated;

create function public.save_website_draft(p_document jsonb, p_revision bigint)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare next_revision bigint;
begin
    if not public.is_website_owner() then
        raise exception 'Owner access required' using errcode = '42501';
    end if;
    update public.website_drafts
      set document = p_document, revision = revision + 1, updated_at = clock_timestamp()
      where site_key = 'portfolio' and owner_id = auth.uid() and revision = p_revision
      returning revision into next_revision;
    if not found then raise exception 'Draft revision conflict' using errcode = '40001'; end if;
    return next_revision;
end;
$$;

create function public.publish_website_draft(p_revision bigint)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
    draft public.website_drafts%rowtype;
    next_version bigint;
begin
    if not public.is_website_owner() then
        raise exception 'Owner access required' using errcode = '42501';
    end if;
    select * into draft from public.website_drafts
      where site_key = 'portfolio' and owner_id = auth.uid() for update;
    if not found then raise exception 'Owner access required' using errcode = '42501'; end if;
    if draft.revision is distinct from p_revision then
        raise exception 'Draft revision conflict' using errcode = '40001';
    end if;
    select coalesce(max(version), 0) + 1 into next_version
      from public.website_versions where site_key = 'portfolio';
    insert into public.website_versions (site_key, version, document)
      values ('portfolio', next_version, draft.document);
    return next_version;
end;
$$;

revoke all on function public.save_website_draft(jsonb, bigint), public.publish_website_draft(bigint) from public, anon;
grant execute on function public.save_website_draft(jsonb, bigint), public.publish_website_draft(bigint) to authenticated;
