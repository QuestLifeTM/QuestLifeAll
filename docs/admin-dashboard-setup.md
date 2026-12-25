# QuestLife Admin Dashboard Setup

## Run Locally

From the project root:

```bash
cd /Users/jabiullah/Documents/QuestLifeProject
```

Run the mobile app:

```bash
npm run app
```

Run the web admin dashboard:

```bash
npm run admin
```

Open the admin pages:

```text
http://localhost:8081/admin/quests
http://localhost:8081/admin/adventure-packs
```

If both projects are running at the same time, Expo may choose a different port for the second project. Use the URL printed in that terminal.

## Supabase Environment

The app needs these values in `.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

## Supabase Migrations

`supabase/migrations/` is the authoritative migration history for QuestLife. Apply
new migrations through the Supabase CLI/deployment process in timestamp order; do not
run a selection of files manually against production.

The files below are the original admin-dashboard setup sequence. They remain useful
historical reference only for an empty, legacy local database:

```text
Database/migrations/001_create_profiles.sql
Database/migrations/002_create_profile_after_email_confirmation.sql
Database/migrations/003_create_quest_content.sql
Database/migrations/004_add_quest_review_workflow.sql
Database/migrations/005_admin_permissions_invites_inbox.sql
```

For the full policy—including how to make a new migration and how to handle the
legacy `Database/migrations/` folder—see [MIGRATION_POLICY.md](MIGRATION_POLICY.md).

The third migration creates:

- `admin_memberships`
- `quests`
- `adventure_packs`
- `adventure_pack_quests`
- `saved_quests`
- `quest_completions`
- `admin_audit_log`

It also enables row level security so normal app users can read only published quests and Adventure Packs, while admins can create and manage content.

The fourth migration adds the admin review workflow for quests:

- `in_review` quest status
- quest `steps`
- review notes and reviewer metadata
- admin read access for profile labels used in the dashboard

The fifth migration adds the super-admin/admin permission model:

- `admin_memberships.permissions`
- `admin_invites`
- `admin_notifications`
- email-first admin login RPCs (retired; login now asks for email and password together)
- draft deletion policy for admins
- server-side guards so only the super admin can publish or archive quests

## Create First Admin

First register and confirm an account in the app. Then find the user id:

```sql
select id, email
from auth.users
order by created_at desc;
```

Grant first super admin access:

```sql
insert into public.admin_memberships (user_id, role, permissions)
values (
  'YOUR_USER_ID_HERE',
  'super_admin',
  array[
    'quests.view_published',
    'quests.view_all',
    'quests.create_draft',
    'quests.submit_review',
    'quests.review_publish',
    'admins.manage',
    'profile.manage',
    'inbox.view'
  ]
)
on conflict (user_id) do update
set role = excluded.role,
    permissions = excluded.permissions;
```

After this, log in with the same account and open:

```text
http://localhost:8081/admin/quests
```

From there, use `/admin/admins` to invite other admins by email and choose their permissions. Invited users become regular admins only. The super admin account is seeded manually in Supabase and is not granted from the dashboard.

### How invitations work

1. A super admin enters an email and permissions, and receives a one-time code to share. The code is stored only as a hash, so it cannot be shown again. **New code** replaces it and keeps the person's progress.
2. The invited person opens `/invite`, enters the email and code, then confirms a second code sent to that email address.
3. They set a password (or confirm their current one if they already use the QuestLife app), then enter their name and username.
4. Finishing creates the `admin_memberships` row. Until then they have no admin access, whatever URL or API they call. Progress is saved after every step.

`admin_invites.status` is only `pending`, `accepted` or `revoked`. The current step and expiry are worked out from the timestamps on the row.

### What it needs

| Piece | Where |
| --- | --- |
| `20261225183000_admin_invitation_codes.sql` | Apply before deploying the functions or the site |
| `admin-auth` and `admin-onboarding` | Supabase Edge Functions |
| `RESEND_API_KEY` and `EMAIL_FROM` | Edge Function secrets. `EMAIL_FROM` must use a domain verified in Resend |
| `20261225183100_retire_admin_email_lookup.sql` | Apply last, once the new admin site is live |

`admin-onboarding` sends its own emails and does not use the Auth email hook, so the mobile app's emails are unaffected.

## Publishing Rules

- `draft` quests and Adventure Packs are visible only to admins.
- `draft` quests can move to review or be deleted.
- Only `published` quests can be archived.
- Publishing happens from the super-admin Review screen, not from draft/detail editing.
- `published` quests and Adventure Packs appear in the mobile app.
- `archived` quests and Adventure Packs are hidden from normal app users.
- Adventure Packs can contain draft quests in admin, but only published content should be used for production packs.

## Verification

These checks should pass after local changes:

```bash
npm run app:typecheck
npm run admin:typecheck
```
