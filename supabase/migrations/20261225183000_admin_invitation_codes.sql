-- Admin invitation codes and resumable onboarding.
-- status stays pending/accepted/revoked. Every other lifecycle state is derived
-- from the timestamps below and expires_at, so there is no second status field.

alter table public.admin_invites
  add column code_hash text,
  add column code_issued_at timestamptz,
  add column user_id uuid references auth.users(id) on delete set null,
  add column created_auth_user boolean not null default false,
  add column redeemed_at timestamptz,
  add column email_verified_at timestamptz,
  add column password_set_at timestamptz,
  add column profile_completed_at timestamptz,
  add column onboarding_draft jsonb not null default '{}'::jsonb;

create index admin_invites_user_id_idx on public.admin_invites (user_id);

-- Browsers read progress only. The code hash and draft stay server-side, and
-- every write goes through an audited server function.
revoke select, insert, update, delete on public.admin_invites from anon, authenticated;
grant select (
  id, email, role, permissions, status, invited_by, accepted_by, accepted_at,
  created_at, updated_at, expires_at, revoked_at, code_issued_at, redeemed_at,
  email_verified_at, password_set_at, profile_completed_at
) on public.admin_invites to authenticated;

-- admin-auth manages existing admins directly and needs exactly these.
grant select, update on public.admin_memberships to service_role;
grant select, insert, delete on public.admin_permissions to service_role;
grant insert on public.admin_audit_logs to service_role;

create table private.admin_onboarding_attempts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('redeem', 'send', 'reset')),
  email_hash text not null,
  ip_hash text,
  succeeded boolean not null,
  created_at timestamptz not null default now()
);
create index admin_onboarding_attempts_email_idx on private.admin_onboarding_attempts (email_hash, kind, created_at);
create index admin_onboarding_attempts_ip_idx on private.admin_onboarding_attempts (ip_hash, kind, created_at);
alter table private.admin_onboarding_attempts enable row level security;
revoke all on private.admin_onboarding_attempts from public, anon, authenticated, service_role;

create function private.admin_sha256(p_value text) returns text
language sql immutable set search_path = '' as $$
  select encode(pg_catalog.sha256(convert_to(p_value, 'UTF8')), 'hex');
$$;

create function private.is_active_super_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_memberships
    where user_id = p_user and role = 'super_admin' and is_active and deleted_at is null
  );
$$;

create function private.grantable_admin_permissions(p_permissions text[]) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct permission order by permission), array[]::text[])
  from unnest(p_permissions) permission
  where permission in (
    'quests.view_published', 'quests.view_all', 'quests.create_draft',
    'quests.submit_review', 'content.delete', 'profile.manage', 'inbox.view'
  );
$$;

-- Audit rows written by server functions have no auth.uid(), so the actor is explicit.
create function private.write_admin_audit_as(
  p_actor uuid, p_action text, p_target uuid, p_email text, p_details jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_audit_logs (actor_id, target_user_id, target_email, action, metadata)
  values (p_actor, p_target, lower(p_email), p_action, coalesce(p_details, '{}'::jsonb));
$$;

-- Keeps only known text fields, trimmed and capped. Nothing else can be stored.
create function private.clean_admin_onboarding_draft(p_draft jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(field, left(btrim(p_draft ->> field), max_length)), '{}'::jsonb)
  from (values ('firstName', 80), ('lastName', 80), ('username', 20), ('bio', 500)) allowed(field, max_length)
  where jsonb_typeof(p_draft -> field) = 'string';
$$;

create function private.admin_username_error(p_username text, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when coalesce(p_username, '') = '' then 'required'
    when p_username !~ '^[A-Za-z0-9_]{3,20}$' then 'format'
    when exists (
      select 1 from public.profiles where lower(username) = lower(p_username) and id <> p_user
    ) then 'taken'
  end;
$$;

create function private.admin_onboarding_step(p_invite public.admin_invites) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_invite.email_verified_at is null then 'email'
    when p_invite.password_set_at is null then 'password'
    when p_invite.profile_completed_at is null then 'profile'
    else 'finish'
  end;
$$;

create function private.admin_state_for(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  membership public.admin_memberships%rowtype;
  invite public.admin_invites%rowtype;
  profile public.profiles%rowtype;
  prefill jsonb;
begin
  select * into membership from public.admin_memberships
  where user_id = p_user and deleted_at is null;
  if found then
    return jsonb_build_object('state', case when membership.is_active then 'active' else 'disabled' end);
  end if;

  select i.* into invite
  from public.admin_invites i
  join auth.users u on u.id = i.user_id and lower(u.email) = lower(i.email)
  where i.user_id = p_user and i.redeemed_at is not null and i.status <> 'accepted';
  if not found then
    return jsonb_build_object('state', 'none');
  end if;
  if invite.status = 'revoked' then
    return jsonb_build_object('state', 'revoked');
  end if;
  if invite.expires_at <= now() then
    return jsonb_build_object('state', 'expired');
  end if;

  select * into profile from public.profiles where id = p_user;
  prefill := jsonb_strip_nulls(jsonb_build_object(
    'firstName', profile.first_name,
    'lastName', profile.last_name,
    'bio', profile.bio,
    -- Usernames ending in the first four characters of the user id were generated,
    -- so the invitee should choose one rather than inherit it.
    'username', case
      when lower(right(profile.username, 5)) <> '_' || left(p_user::text, 4) then profile.username
    end
  ));

  return jsonb_build_object(
    'state', 'onboarding',
    'step', private.admin_onboarding_step(invite),
    'email', invite.email,
    'expiresAt', invite.expires_at,
    'existingAccount', not invite.created_auth_user,
    'profile', prefill || invite.onboarding_draft
  );
end;
$$;

-- What the signed-in browser may know about itself.
create function public.get_my_admin_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.admin_state_for((select auth.uid()));
$$;

create function public.admin_issue_invite(
  p_actor uuid, p_email text, p_permissions text[], p_code_hash text,
  p_expires_at timestamptz, p_draft jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  clean_email text := lower(btrim(p_email));
  clean_permissions text[] := private.grantable_admin_permissions(p_permissions);
  existing public.admin_invites%rowtype;
  member record;
  invite_id uuid;
begin
  if not private.is_active_super_admin(p_actor) then
    raise exception 'FORBIDDEN';
  end if;
  if clean_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(clean_email) > 254 then
    return jsonb_build_object('error', 'invalid_email');
  end if;
  if p_code_hash !~ '^[0-9a-f]{64}$' or p_expires_at <= now() or p_expires_at > now() + interval '31 days' then
    raise exception 'INVALID_INVITE_INPUT';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('admin_invite:' || clean_email, 0));

  select m.is_active into member
  from public.admin_memberships m join auth.users u on u.id = m.user_id
  where lower(u.email) = clean_email and m.deleted_at is null;
  if found then
    return jsonb_build_object('error', case when member.is_active then 'already_admin' else 'admin_disabled' end);
  end if;

  select * into existing from public.admin_invites where lower(email) = clean_email for update;
  if found and existing.status = 'pending' and existing.expires_at > now() then
    return jsonb_build_object('error', 'already_invited');
  end if;

  insert into public.admin_invites as i (
    email, role, permissions, status, invited_by, expires_at, code_hash, code_issued_at, onboarding_draft
  ) values (
    clean_email, 'admin', clean_permissions, 'pending', p_actor, p_expires_at, p_code_hash, now(),
    private.clean_admin_onboarding_draft(p_draft)
  )
  on conflict (email) do update set
    role = 'admin', permissions = excluded.permissions, status = 'pending',
    invited_by = excluded.invited_by, expires_at = excluded.expires_at,
    code_hash = excluded.code_hash, code_issued_at = excluded.code_issued_at,
    onboarding_draft = excluded.onboarding_draft, created_at = now(),
    accepted_by = null, accepted_at = null, revoked_at = null, redeemed_at = null,
    email_verified_at = null, password_set_at = null, profile_completed_at = null,
    user_id = null, created_auth_user = false
  returning i.id into invite_id;

  perform private.write_admin_audit_as(p_actor, 'admin_invite', null, clean_email,
    jsonb_build_object('permissions', clean_permissions, 'expiresAt', p_expires_at));
  return jsonb_build_object('id', invite_id, 'email', clean_email, 'expiresAt', p_expires_at);
end;
$$;

create function public.admin_manage_invite(
  p_actor uuid, p_invite uuid, p_action text,
  p_code_hash text default null, p_expires_at timestamptz default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  invite public.admin_invites%rowtype;
  removable uuid;
begin
  if not private.is_active_super_admin(p_actor) then
    raise exception 'FORBIDDEN';
  end if;
  select * into invite from public.admin_invites where id = p_invite for update;
  if not found or invite.status <> 'pending' then
    return jsonb_build_object('error', 'invite_not_pending');
  end if;

  if p_action = 'revoke' then
    update public.admin_invites
    set status = 'revoked', revoked_at = now(), code_hash = null, onboarding_draft = '{}'::jsonb
    where id = invite.id;
    -- Only an account this process created, never confirmed and never made an admin.
    select u.id into removable from auth.users u
    where u.id = invite.user_id and invite.created_auth_user and u.email_confirmed_at is null
      and not exists (select 1 from public.admin_memberships m where m.user_id = u.id);
    perform private.write_admin_audit_as(p_actor, 'admin_invite_revoked', invite.user_id, invite.email);
    return jsonb_build_object('id', invite.id, 'removableUserId', removable);
  end if;

  if p_expires_at is null or p_expires_at <= now() or p_expires_at > now() + interval '31 days' then
    raise exception 'INVALID_INVITE_INPUT';
  end if;

  if p_action = 'reissue' then
    if p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$' then
      raise exception 'INVALID_INVITE_INPUT';
    end if;
    update public.admin_invites
    set code_hash = p_code_hash, code_issued_at = now(), expires_at = p_expires_at, invited_by = p_actor
    where id = invite.id;
    perform private.write_admin_audit_as(p_actor, 'admin_invite_code_reissued', invite.user_id, invite.email,
      jsonb_build_object('expiresAt', p_expires_at));
  elsif p_action = 'extend' then
    -- Adds the chosen time to whatever is left, so extending never shortens an invitation.
    p_expires_at := least(greatest(invite.expires_at, now()) + (p_expires_at - now()), now() + interval '31 days');
    update public.admin_invites set expires_at = p_expires_at where id = invite.id;
    perform private.write_admin_audit_as(p_actor, 'admin_invite_extended', invite.user_id, invite.email,
      jsonb_build_object('expiresAt', p_expires_at));
  else
    raise exception 'INVALID_INVITE_INPUT';
  end if;
  return jsonb_build_object('id', invite.id, 'email', invite.email, 'expiresAt', p_expires_at);
end;
$$;

-- Checks a code without raising, so failed attempts are recorded rather than rolled back.
create function public.admin_onboarding_check_code(p_email text, p_code_hash text, p_ip text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  clean_email text := lower(btrim(p_email));
  hashed_email text := private.admin_sha256(clean_email);
  hashed_ip text := private.admin_sha256(coalesce(p_ip, 'unknown'));
  since timestamptz := now() - interval '15 minutes';
  invite public.admin_invites%rowtype;
  account record;
  valid boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('admin_redeem:' || hashed_email, 0));
  delete from private.admin_onboarding_attempts where created_at < now() - interval '1 day';

  if (select count(*) from private.admin_onboarding_attempts
      where ip_hash = hashed_ip and kind = 'redeem' and not succeeded and created_at > since) >= 20 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  select * into invite from public.admin_invites
  where lower(email) = clean_email and status = 'pending' and expires_at > now()
    and code_hash is not null and code_hash = p_code_hash;
  valid := found and not exists (
    select 1 from public.admin_memberships m join auth.users u on u.id = m.user_id
    where lower(u.email) = clean_email and m.deleted_at is null
  );

  insert into private.admin_onboarding_attempts (kind, email_hash, ip_hash, succeeded)
  values ('redeem', hashed_email, hashed_ip, valid);

  if not valid then
    -- The per-email limit applies to wrong codes only. A stranger guessing against a
    -- known address therefore cannot lock out the person holding the real code.
    if (select count(*) from private.admin_onboarding_attempts
        where email_hash = hashed_email and kind = 'redeem' and not succeeded and created_at > since) > 5 then
      return jsonb_build_object('error', 'rate_limited');
    end if;
    return jsonb_build_object('error', 'invalid_code');
  end if;

  select u.id, u.email_confirmed_at is not null as confirmed into account
  from auth.users u where lower(u.email) = clean_email;
  return jsonb_build_object('inviteId', invite.id, 'email', clean_email,
    'userId', account.id, 'confirmed', coalesce(account.confirmed, false));
end;
$$;

create function public.admin_onboarding_bind(
  p_invite uuid, p_code_hash text, p_user uuid, p_created boolean
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  invite public.admin_invites%rowtype;
begin
  select i.* into invite from public.admin_invites i
  join auth.users u on u.id = p_user and lower(u.email) = lower(i.email)
  where i.id = p_invite and i.status = 'pending' and i.expires_at > now() and i.code_hash = p_code_hash
  for update of i;
  if not found then return false; end if;

  if invite.user_id is distinct from p_user then
    update public.admin_invites
    set user_id = p_user, created_auth_user = p_created, redeemed_at = now(),
        email_verified_at = null, password_set_at = null, profile_completed_at = null
    where id = invite.id;
    perform private.write_admin_audit_as(p_user, 'admin_invite_code_redeemed', p_user, invite.email);
  end if;
  return true;
end;
$$;

-- One email a minute and ten an hour for each address.
-- p_release gives the slot back when delivery failed, so a retry can send at once.
create function public.admin_onboarding_claim_send(p_email text, p_release boolean default false) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  hashed_email text := private.admin_sha256(lower(btrim(p_email)));
begin
  perform pg_advisory_xact_lock(hashtextextended('admin_send:' || hashed_email, 0));
  if p_release then
    delete from private.admin_onboarding_attempts where id = (
      select max(id) from private.admin_onboarding_attempts where email_hash = hashed_email and kind = 'send'
    );
    return true;
  end if;
  if exists (select 1 from private.admin_onboarding_attempts
             where email_hash = hashed_email and kind = 'send' and created_at > now() - interval '55 seconds')
    or (select count(*) from private.admin_onboarding_attempts
        where email_hash = hashed_email and kind = 'send' and created_at > now() - interval '1 hour') >= 10
  then return false; end if;
  insert into private.admin_onboarding_attempts (kind, email_hash, succeeded) values ('send', hashed_email, true);
  return true;
end;
$$;

-- Says whether a password-reset email should go out. Callers must answer the
-- browser identically either way.
create function public.admin_onboarding_can_reset(p_email text, p_ip text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  clean_email text := lower(btrim(p_email));
  hashed_ip text := private.admin_sha256(coalesce(p_ip, 'unknown'));
begin
  if (select count(*) from private.admin_onboarding_attempts
      where ip_hash = hashed_ip and kind = 'reset' and created_at > now() - interval '15 minutes') >= 10 then
    return false;
  end if;
  insert into private.admin_onboarding_attempts (kind, email_hash, ip_hash, succeeded)
  values ('reset', private.admin_sha256(clean_email), hashed_ip, true);

  return exists (
    select 1 from auth.users u
    where lower(u.email) = clean_email and u.email_confirmed_at is not null and (
      exists (select 1 from public.admin_memberships m
              where m.user_id = u.id and m.is_active and m.deleted_at is null)
      or exists (select 1 from public.admin_invites i
                 where i.user_id = u.id and i.status = 'pending' and i.expires_at > now()
                   and i.password_set_at is not null)
    )
  );
end;
$$;

-- p_otp_at and p_password_at come from the amr claim of a token the server has
-- already validated. They have one-second precision.
create function public.admin_onboarding_sync(
  p_user uuid, p_otp_at timestamptz default null, p_password_at timestamptz default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.admin_invites i
  set email_verified_at = p_otp_at
  from auth.users u
  where i.user_id = p_user and u.id = p_user and lower(u.email) = lower(i.email)
    and u.email_confirmed_at is not null and i.status = 'pending' and i.expires_at > now()
    and i.email_verified_at is null and p_otp_at >= date_trunc('second', i.redeemed_at);

  update public.admin_invites i
  set password_set_at = p_password_at
  where i.user_id = p_user and i.status = 'pending' and i.expires_at > now()
    and i.password_set_at is null and p_password_at >= date_trunc('second', i.email_verified_at);

  return private.admin_state_for(p_user);
end;
$$;

create function public.admin_onboarding_save_profile(p_user uuid, p_draft jsonb, p_submit boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  invite public.admin_invites%rowtype;
  draft jsonb;
  errors jsonb := '{}'::jsonb;
  username_error text;
begin
  select * into invite from public.admin_invites
  where user_id = p_user and status = 'pending' and expires_at > now() for update;
  if not found or invite.email_verified_at is null or invite.password_set_at is null then
    return jsonb_build_object('error', 'step_not_available');
  end if;

  draft := invite.onboarding_draft || private.clean_admin_onboarding_draft(p_draft);
  username_error := private.admin_username_error(draft ->> 'username', p_user);
  if username_error is not null and (p_submit or username_error <> 'required') then
    errors := errors || jsonb_build_object('username', username_error);
  end if;
  if p_submit then
    if coalesce(draft ->> 'firstName', '') = '' then errors := errors || '{"firstName":"required"}'; end if;
    if coalesce(draft ->> 'lastName', '') = '' then errors := errors || '{"lastName":"required"}'; end if;
  end if;

  update public.admin_invites
  set onboarding_draft = draft,
      profile_completed_at = case when p_submit and errors = '{}'::jsonb then now() end
  where id = invite.id;
  return jsonb_build_object('errors', errors, 'state', private.admin_state_for(p_user));
end;
$$;

-- The only place an invitation becomes admin access.
create function public.admin_onboarding_complete(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  invite public.admin_invites%rowtype;
  draft jsonb;
  username_error text;
  granted text[];
begin
  select i.* into invite from public.admin_invites i
  join auth.users u on u.id = i.user_id and lower(u.email) = lower(i.email) and u.email_confirmed_at is not null
  where i.user_id = p_user for update of i;
  if not found then return jsonb_build_object('error', 'step_not_available'); end if;

  if exists (select 1 from public.admin_memberships where user_id = p_user and deleted_at is null) then
    return jsonb_build_object('state', private.admin_state_for(p_user));
  end if;
  if invite.status <> 'pending' or invite.expires_at <= now()
    or private.admin_onboarding_step(invite) <> 'finish' then
    return jsonb_build_object('error', 'step_not_available', 'state', private.admin_state_for(p_user));
  end if;
  if not private.is_active_super_admin(invite.invited_by) then
    return jsonb_build_object('error', 'inviter_inactive');
  end if;

  draft := invite.onboarding_draft;
  username_error := private.admin_username_error(draft ->> 'username', p_user);
  if username_error is null then
    begin
      insert into public.profiles as p (id, email, first_name, last_name, username, display_name, bio)
      values (p_user, invite.email, draft ->> 'firstName', draft ->> 'lastName', draft ->> 'username',
        concat_ws(' ', draft ->> 'firstName', draft ->> 'lastName'), nullif(draft ->> 'bio', ''))
      on conflict (id) do update set
        first_name = excluded.first_name, last_name = excluded.last_name, username = excluded.username,
        display_name = coalesce(nullif(btrim(p.display_name), ''), excluded.display_name),
        bio = case when draft ? 'bio' then excluded.bio else p.bio end;
    exception when unique_violation or check_violation then
      username_error := 'taken';
    end;
  end if;
  if username_error is not null then
    update public.admin_invites set profile_completed_at = null where id = invite.id;
    return jsonb_build_object('errors', jsonb_build_object('username', username_error),
      'state', private.admin_state_for(p_user));
  end if;

  granted := private.grantable_admin_permissions(invite.permissions);
  insert into public.admin_memberships as m (user_id, role, permissions, created_by, is_active)
  values (p_user, 'admin', granted, invite.invited_by, true)
  on conflict (user_id) do update set
    role = 'admin', permissions = excluded.permissions, created_by = excluded.created_by,
    is_active = true, disabled_at = null, deleted_at = null
  where m.deleted_at is not null;

  delete from public.admin_permissions where admin_id = p_user;
  insert into public.admin_permissions (admin_id, permission_name) select p_user, unnest(granted);

  update public.admin_invites
  set status = 'accepted', accepted_by = p_user, accepted_at = now(),
      code_hash = null, onboarding_draft = '{}'::jsonb
  where id = invite.id;
  perform private.write_admin_audit_as(p_user, 'admin_invite_accepted', p_user, invite.email,
    jsonb_build_object('permissions', granted));
  return jsonb_build_object('state', private.admin_state_for(p_user));
end;
$$;

-- Older admin builds call this on every sign-in, so it must keep succeeding. It no
-- longer grants anything: access is created only by admin_onboarding_complete.
create or replace function public.accept_admin_invite() returns void
language sql security definer set search_path = '' as $$ select; $$;

do $$
declare fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname in (
      'get_my_admin_state', 'admin_issue_invite', 'admin_manage_invite', 'admin_onboarding_check_code',
      'admin_onboarding_bind', 'admin_onboarding_claim_send', 'admin_onboarding_can_reset',
      'admin_onboarding_sync', 'admin_onboarding_save_profile', 'admin_onboarding_complete'))
    or (n.nspname = 'private' and p.proname in (
      'admin_sha256', 'is_active_super_admin', 'grantable_admin_permissions', 'write_admin_audit_as',
      'clean_admin_onboarding_draft', 'admin_username_error', 'admin_onboarding_step', 'admin_state_for'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', fn);
    if fn::text like '%get_my_admin_state%' then
      execute format('grant execute on function %s to authenticated', fn);
    elsif fn::text like '%admin_issue_invite%' or fn::text like '%admin_manage_invite%'
      or fn::text like '%admin_onboarding_check_code%' or fn::text like '%admin_onboarding_bind%'
      or fn::text like '%admin_onboarding_claim_send%' or fn::text like '%admin_onboarding_can_reset%'
      or fn::text like '%admin_onboarding_sync%' or fn::text like '%admin_onboarding_save_profile%'
      or fn::text like '%admin_onboarding_complete%' then
      execute format('grant execute on function %s to service_role', fn);
    end if;
  end loop;
end;
$$;
