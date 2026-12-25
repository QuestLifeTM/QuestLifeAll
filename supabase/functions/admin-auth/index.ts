import { createClient } from "https://esm.sh/@supabase/supabase-js@2.110.0";

type AdminPermission =
  | "quests.view_published"
  | "quests.view_all"
  | "quests.create_draft"
  | "quests.submit_review"
  | "quests.review_publish"
  | "content.delete"
  | "admins.manage"
  | "profile.manage"
  | "inbox.view";

type AdminAction =
  | {
      action: "create_invite";
      email: string;
      permissions: AdminPermission[];
      expiresInDays?: number;
      firstName?: string;
      lastName?: string;
    }
  | {
      action: "reissue_code" | "extend_invite";
      inviteId: string;
      expiresInDays?: number;
    }
  | {
      action: "revoke_invite";
      inviteId: string;
    }
  | {
      action: "update_access";
      userId: string;
      permissions: AdminPermission[];
    }
  | {
      action: "disable" | "reactivate" | "delete";
      userId: string;
    };

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
};

const grantablePermissions: AdminPermission[] = [
  "quests.view_published",
  "quests.view_all",
  "quests.create_draft",
  "quests.submit_review",
  "content.delete",
  "profile.manage",
  "inbox.view",
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizePermissions(permissions: AdminPermission[]) {
  const allowed = new Set(grantablePermissions);
  return [...new Set(permissions)].filter((permission) => allowed.has(permission));
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

async function insertAudit(
  adminClient: ReturnType<typeof createClient>,
  actorId: string,
  action: string,
  targetUserId?: string | null,
  targetEmail?: string | null,
  metadata: Record<string, unknown> = {},
) {
  const { error } = await adminClient.from("admin_audit_logs").insert({
    action,
    actor_id: actorId,
    metadata,
    target_email: targetEmail ? normalizeEmail(targetEmail) : null,
    target_user_id: targetUserId ?? null,
  });
  if (error) throw error;
}

const inviteErrors: Record<string, string> = {
  admin_disabled: "This person is a disabled admin. Reactivate them instead of inviting them again.",
  already_admin: "This person is already an admin.",
  already_invited: "This person already has an open invitation. Create a new code for it instead.",
  invalid_email: "Enter a valid email address.",
  invite_not_pending: "This invitation is no longer open. Refresh the page to see its current status.",
};

function expiryFrom(days: unknown) {
  const allowed = [1, 3, 7, 14];
  const value = typeof days === "number" && allowed.includes(days) ? days : 7;
  return new Date(Date.now() + value * 24 * 60 * 60 * 1000).toISOString();
}

// 16 characters from a 32-character alphabet without I, L, O or U: 80 random bits.
function createInvitationCode() {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const characters = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => alphabet[byte % 32]).join("");
  return characters.match(/.{4}/g)!.join("-");
}

async function hashInvitationCode(code: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code.replaceAll("-", "")));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function inviteRpc(adminClient: ReturnType<typeof createClient>, name: string, args: Record<string, unknown>) {
  const { data, error } = await adminClient.rpc(name, args);
  if (error) throw error;
  return data as Record<string, unknown> & { error?: string };
}

async function requireSuperAdmin(req: Request, adminClient: ReturnType<typeof createClient>) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) throw json({ error: "Sign in again to continue." }, 401);

  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: userData, error: userError } = await adminClient.auth.getUser(token);
  if (userError || !userData.user) throw json({ error: "Sign in again to continue." }, 401);

  const { data: membership, error: membershipError } = await adminClient
    .from("admin_memberships")
    .select("user_id, role, is_active, deleted_at")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (membershipError) throw membershipError;
  if (
    !membership ||
    membership.role !== "super_admin" ||
    !membership.is_active ||
    membership.deleted_at
  ) {
    throw json({ error: "Only super admins can manage admin access." }, 403);
  }

  return userData.user;
}

async function getTargetEmail(adminClient: ReturnType<typeof createClient>, userId: string) {
  const { data: userData, error } = await adminClient.auth.admin.getUserById(userId);
  if (error) throw error;
  return userData.user.email ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = requiredEnv("SUPABASE_URL");
    const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const actor = await requireSuperAdmin(req, adminClient);
    const input = (await req.json()) as AdminAction;

    if (input.action === "create_invite") {
      const code = createInvitationCode();
      const result = await inviteRpc(adminClient, "admin_issue_invite", {
        p_actor: actor.id,
        p_code_hash: await hashInvitationCode(code),
        p_draft: { firstName: input.firstName, lastName: input.lastName },
        p_email: String(input.email ?? ""),
        p_expires_at: expiryFrom(input.expiresInDays),
        p_permissions: Array.isArray(input.permissions) ? input.permissions : [],
      });
      if (result.error) return json({ error: inviteErrors[result.error] }, 400);
      return json({ ...result, code });
    }

    if (input.action === "reissue_code" || input.action === "extend_invite") {
      const code = input.action === "reissue_code" ? createInvitationCode() : null;
      const result = await inviteRpc(adminClient, "admin_manage_invite", {
        p_action: code ? "reissue" : "extend",
        p_actor: actor.id,
        p_code_hash: code ? await hashInvitationCode(code) : null,
        p_expires_at: expiryFrom(input.expiresInDays),
        p_invite: input.inviteId,
      });
      if (result.error) return json({ error: inviteErrors[result.error] }, 400);
      return json(code ? { ...result, code } : result);
    }

    if (input.action === "revoke_invite") {
      const result = await inviteRpc(adminClient, "admin_manage_invite", {
        p_action: "revoke",
        p_actor: actor.id,
        p_invite: input.inviteId,
      });
      if (result.error) return json({ error: inviteErrors[result.error] }, 400);
      if (typeof result.removableUserId === "string") {
        const { error } = await adminClient.auth.admin.deleteUser(result.removableUserId);
        // The invitation is already revoked, so a leftover unconfirmed account is harmless.
        if (error) console.error("Unused invited account was not removed", error.message);
      }
      return json({ ok: true });
    }

    if (input.action === "update_access") {
      const permissions = normalizePermissions(input.permissions);

      const { data: membership, error: membershipError } = await adminClient
        .from("admin_memberships")
        .select("role")
        .eq("user_id", input.userId)
        .is("deleted_at", null)
        .maybeSingle();
      if (membershipError) throw membershipError;
      if (!membership) return json({ error: "Admin account not found." }, 404);
      if (membership.role === "super_admin") {
        return json({ error: "Super Admin permissions cannot be changed here." }, 400);
      }

      const { error: updateError } = await adminClient
        .from("admin_memberships")
        .update({
          permissions,
          role: "admin",
        })
        .eq("user_id", input.userId);
      if (updateError) throw updateError;

      const { error: clearError } = await adminClient.from("admin_permissions").delete().eq("admin_id", input.userId);
      if (clearError) throw clearError;
      if (permissions.length) {
        const { error: permissionError } = await adminClient.from("admin_permissions").insert(
          permissions.map((permission) => ({
            admin_id: input.userId,
            permission_name: permission,
          })),
        );
        if (permissionError) throw permissionError;
      }

      await insertAudit(adminClient, actor.id, "admin_permission_change", input.userId, null, {
        permissions,
      });

      return json({ ok: true });
    }

    const { data: membership, error: membershipError } = await adminClient
      .from("admin_memberships")
      .select("role")
      .eq("user_id", input.userId)
      .is("deleted_at", null)
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership) return json({ error: "Admin account not found." }, 404);
    if (membership.role === "super_admin") {
      return json({ error: "Super Admin cannot be disabled or deleted here." }, 400);
    }

    const targetEmail = await getTargetEmail(adminClient, input.userId);

    if (input.action === "disable" || input.action === "reactivate") {
      const isActive = input.action === "reactivate";
      const { error } = await adminClient
        .from("admin_memberships")
        .update({
          disabled_at: isActive ? null : new Date().toISOString(),
          is_active: isActive,
        })
        .eq("user_id", input.userId);
      if (error) throw error;

      await insertAudit(
        adminClient,
        actor.id,
        isActive ? "admin_reactivated" : "admin_disabled",
        input.userId,
        targetEmail,
      );
      return json({ ok: true });
    }

    if (input.action === "delete") {
      const now = new Date().toISOString();
      const { error: membershipDeleteError } = await adminClient
        .from("admin_memberships")
        .update({
          deleted_at: now,
          disabled_at: now,
          is_active: false,
          permissions: [],
        })
        .eq("user_id", input.userId);
      if (membershipDeleteError) throw membershipDeleteError;

      const { error: permissionDeleteError } = await adminClient
        .from("admin_permissions")
        .delete()
        .eq("admin_id", input.userId);
      if (permissionDeleteError) throw permissionDeleteError;

      await insertAudit(adminClient, actor.id, "admin_deleted", input.userId, targetEmail);
      return json({ ok: true });
    }

    return json({ error: "Unsupported admin action." }, 400);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Admin request failed. Please try again." }, 500);
  }
});
