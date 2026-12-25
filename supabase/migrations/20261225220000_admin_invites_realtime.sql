-- Lets the super admin dashboard refresh pending invitations as they are accepted.
-- Realtime applies the existing super-admin RLS policy, so only super admins receive these events.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'admin_invites'
  ) then
    alter publication supabase_realtime add table public.admin_invites;
  end if;
end;
$$;
