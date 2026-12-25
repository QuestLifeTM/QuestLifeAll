import { useState } from "react";
import { Switch, Text, View } from "react-native";

import { defaultAdminPermissions, grantableAdminPermissions, permissionDescriptions, permissionLabels } from "@/components/admin/adminPermissions";
import { ActionButton, Field, nova, Panel, Segmented, Theme } from "@/components/admin/ui";
import { AdminPermission, CreateAdminInviteInput, inviteExpiryDays } from "@/types/content";

const expiryOptions = inviteExpiryDays.map(String);

export function AdminInviteForm({
  busy,
  compact,
  onCancel,
  onSubmit,
  t,
}: {
  busy: boolean;
  compact: boolean;
  onCancel: () => void;
  onSubmit: (input: CreateAdminInviteInput) => void;
  t: Theme;
}) {
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [expiresIn, setExpiresIn] = useState("7");
  const [permissions, setPermissions] = useState<AdminPermission[]>(defaultAdminPermissions);

  function togglePermission(permission: AdminPermission) {
    setPermissions((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission],
    );
  }

  function submit() {
    onSubmit({
      email,
      expiresInDays: inviteExpiryDays.find((days) => String(days) === expiresIn) ?? 7,
      firstName,
      lastName,
      permissions,
    });
  }

  return (
    <Panel t={t} style={{ overflow: "hidden" }}>
      <View style={{ padding: 22, gap: 8, borderBottomWidth: 1, borderBottomColor: t.border }}>
        <Text style={{ color: t.text, fontSize: 24, fontWeight: "600" }}>Invite an admin</Text>
        <Text style={{ color: t.muted, fontWeight: "500", lineHeight: 20 }}>You will get a one-time code to share with them. No email is sent.</Text>
      </View>
      <View style={{ padding: 22, gap: 24 }}>
        <Field editable={!busy} label="Email address" t={t} value={email} onChangeText={setEmail} placeholder="name@example.com" />
        <View style={{ flexDirection: compact ? "column" : "row", gap: compact ? 24 : 16 }}>
          <View style={{ flex: compact ? undefined : 1 }}>
            <Field editable={!busy} label="First name (optional)" t={t} value={firstName} onChangeText={setFirstName} />
          </View>
          <View style={{ flex: compact ? undefined : 1 }}>
            <Field editable={!busy} label="Last name (optional)" t={t} value={lastName} onChangeText={setLastName} />
          </View>
        </View>
        <View role="group" accessibilityLabel="Invitation expires after" style={{ gap: 8 }}>
          <Text style={{ color: t.faint, fontSize: 12, fontWeight: "600", letterSpacing: 0.2 }}>Invitation expires after</Text>
          <Segmented options={expiryOptions} t={t} value={expiresIn} onChange={setExpiresIn} renderLabel={(days) => days === "1" ? "1 day" : `${days} days`} />
        </View>
        <View style={{ gap: 10 }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: "600" }}>Permissions</Text>
            <Text style={{ color: t.muted, fontWeight: "500" }}>Grant only the tools this admin needs. You can change these later.</Text>
          </View>
          <View style={{ borderTopWidth: 1, borderTopColor: t.border }}>
            {grantableAdminPermissions.map((permission) => {
              const enabled = permissions.includes(permission);
              return (
                <View key={permission} style={{ minHeight: 76, borderBottomWidth: 1, borderBottomColor: t.border, paddingVertical: 14, flexDirection: "row", alignItems: "center", gap: 16 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ color: t.text, fontWeight: "600" }}>{permissionLabels[permission]}</Text>
                    <Text style={{ color: t.muted, fontSize: 13, fontWeight: "600", lineHeight: 18 }}>{permissionDescriptions[permission]}</Text>
                  </View>
                  <Switch accessibilityLabel={`${enabled ? "Remove" : "Grant"} ${permissionLabels[permission]}`} disabled={busy} onValueChange={() => togglePermission(permission)} trackColor={{ false: t.border, true: nova.blue }} thumbColor="#ffffff" value={enabled} />
                </View>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: compact ? "column-reverse" : "row", justifyContent: "space-between", gap: 12 }}>
          <ActionButton secondary disabled={busy} icon="arrow-back" label="Go back" onPress={onCancel} t={t} />
          <ActionButton disabled={busy || !email.trim()} icon="person-add-outline" label={busy ? "Creating code..." : "Invite admin"} onPress={submit} t={t} />
        </View>
      </View>
    </Panel>
  );
}
