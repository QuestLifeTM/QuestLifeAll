import { Text, View } from "react-native";

import { ActionButton, formatDate, nova, Panel, Pill, PillTone, Theme } from "@/components/admin/ui";
import { AdminInvite } from "@/types/content";

const tones = {
  blue: { bg: "rgba(37,99,235,0.14)", text: nova.blue, border: "rgba(37,99,235,0.34)" },
  green: { bg: "rgba(34,197,94,0.14)", text: nova.greenText, border: "rgba(34,197,94,0.32)" },
  orange: { bg: "rgba(249,115,22,0.14)", text: nova.orange, border: "rgba(249,115,22,0.32)" },
  red: { bg: "rgba(239,68,68,0.14)", text: nova.red, border: "rgba(239,68,68,0.32)" },
} satisfies Record<string, PillTone>;

function isExpired(invite: AdminInvite) {
  return !!invite.expiresAt && new Date(invite.expiresAt).getTime() <= Date.now();
}

function inviteStatus(invite: AdminInvite): { label: string; tone: PillTone } {
  if (isExpired(invite)) return { label: "Expired", tone: tones.red };
  if (!invite.codeIssuedAt) return { label: "Needs a code", tone: tones.orange };
  if (!invite.redeemedAt) return { label: "Awaiting acceptance", tone: tones.blue };
  if (!invite.emailVerifiedAt) return { label: "Verifying email", tone: tones.blue };
  if (!invite.passwordSetAt) return { label: "Setting password", tone: tones.blue };
  if (!invite.profileCompletedAt) return { label: "Completing profile", tone: tones.blue };
  return { label: "Ready to finish", tone: tones.green };
}

export function PendingInvites({
  busy,
  compact,
  invites,
  onExtend,
  onNewCode,
  onRevoke,
  t,
}: {
  busy: boolean;
  compact: boolean;
  invites: AdminInvite[];
  onExtend: (invite: AdminInvite) => void;
  onNewCode: (invite: AdminInvite) => void;
  onRevoke: (invite: AdminInvite) => void;
  t: Theme;
}) {
  return (
    <Panel t={t} style={{ overflow: "hidden" }}>
      <View style={{ padding: 22, gap: 5 }}>
        <Text style={{ color: t.text, fontSize: 22, fontWeight: "600" }}>Pending invitations</Text>
        <Text style={{ color: t.muted, fontWeight: "500", lineHeight: 20 }}>People who have been invited but have not finished setting up their access.</Text>
      </View>
      {invites.map((invite) => {
        const status = inviteStatus(invite);
        return (
          <View key={invite.id} style={{ borderTopColor: t.border, borderTopWidth: 1, padding: 18, flexDirection: compact ? "column" : "row", gap: 14, alignItems: compact ? "stretch" : "center" }}>
            <View style={{ flex: compact ? undefined : 1, minWidth: 0, gap: 4 }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: "600" }}>{invite.email}</Text>
              <Text style={{ color: t.muted, fontSize: 13, fontWeight: "500" }}>{isExpired(invite) ? "Expired" : "Expires"} {formatDate(invite.expiresAt)}</Text>
            </View>
            <View style={{ alignSelf: compact ? "flex-start" : "center" }}>
              <Pill t={t} tone={t.mode === "light" ? { ...status.tone, text: t.text } : status.tone}>{status.label}</Pill>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <ActionButton secondary accessibilityLabel={`New code for ${invite.email}`} disabled={busy} icon="key-outline" label="New code" onPress={() => onNewCode(invite)} t={t} />
              <ActionButton secondary accessibilityLabel={`Extend 7 days for ${invite.email}`} disabled={busy} icon="time-outline" label="Extend 7 days" onPress={() => onExtend(invite)} t={t} />
              <ActionButton danger accessibilityLabel={`Revoke invitation for ${invite.email}`} disabled={busy} icon="close-circle-outline" label="Revoke" onPress={() => onRevoke(invite)} t={t} />
            </View>
          </View>
        );
      })}
      {!invites.length ? (
        <View style={{ borderTopColor: t.border, borderTopWidth: 1, padding: 22 }}>
          <Text style={{ color: t.muted, fontWeight: "500" }}>No pending invitations.</Text>
        </View>
      ) : null}
    </Panel>
  );
}
