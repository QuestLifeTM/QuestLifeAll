-- Apply only after the admin site with combined email and password login is live.
-- Earlier builds call this function before showing the password field.
-- It let anyone check whether an email belonged to an admin.
revoke all on function public.get_admin_login_state(text) from public, anon, authenticated;
