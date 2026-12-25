import { useEffect, useRef, useState } from "react";
import { Platform, Text, useWindowDimensions, View } from "react-native";

import { ActionButton, formatDate, Panel, Theme } from "@/components/admin/ui";
import { IssuedAdminInvite } from "@/types/content";

const INVITE_URL = `${Platform.OS === "web" && typeof window !== "undefined" ? window.location.origin : "https://admin.myquestlife.app"}/invite`;
const monospace = Platform.select({ web: "ui-monospace, Menlo, Consolas, monospace", ios: "Menlo", default: "monospace" });

type CopyTarget = "code" | "message";

function formatInviteCode(code: string) {
  return code.replace(/[^A-Za-z0-9]/g, "").match(/.{1,4}/g)?.join("-") ?? code;
}

export function InviteCodePanel({ invite, onDone, t }: { invite: IssuedAdminInvite; onDone: () => void; t: Theme }) {
  const { width } = useWindowDimensions();
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [failed, setFailed] = useState<CopyTarget | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const narrow = width < 560;
  const code = formatInviteCode(invite.code);
  const expiryDate = formatDate(invite.expiresAt);
  const shareMessage = [
    "You're invited to join the QuestLife admin dashboard.",
    "",
    `1. Go to ${INVITE_URL}`,
    `2. Enter your email: ${invite.email}`,
    `3. Enter your invitation code: ${code}`,
    "",
    `The code expires on ${expiryDate}. Please keep it private.`,
  ].join("\n");

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  async function copy(target: CopyTarget) {
    clearTimeout(resetTimer.current);
    setCopied(null);
    setFailed(null);
    try {
      await navigator.clipboard.writeText(target === "code" ? code : shareMessage);
      setCopied(target);
      resetTimer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      setFailed(target);
    }
  }

  return (
    <Panel t={t} style={{ overflow: "hidden" }}>
      <View style={{ padding: 22, gap: 8, borderBottomWidth: 1, borderBottomColor: t.border }}>
        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 24, fontWeight: "600" }}>Share this invitation code</Text>
        <Text style={{ color: t.muted, fontWeight: "500", lineHeight: 20 }}>For {invite.email}. Expires {expiryDate}.</Text>
      </View>
      <View style={{ padding: 22, gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Text style={{ color: t.faint, fontSize: 12, fontWeight: "600", letterSpacing: 0.2 }}>Invitation code</Text>
          <View style={{ alignItems: "center", borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.input, paddingHorizontal: 12, paddingVertical: 22 }}>
            <Text selectable style={{ color: t.text, fontFamily: monospace, fontSize: narrow ? 20 : 32, fontWeight: "600", letterSpacing: narrow ? 0 : 1, textAlign: "center" }}>{code}</Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: narrow ? "column" : "row", gap: 10 }}>
            <ActionButton icon={copied === "code" ? "checkmark" : "copy-outline"} label={copied === "code" ? "Copied" : "Copy code"} onPress={() => copy("code")} t={t} />
            <ActionButton secondary icon={copied === "message" ? "checkmark" : "chatbox-outline"} label={copied === "message" ? "Copied" : "Copy message"} onPress={() => copy("message")} t={t} />
          </View>
          <View accessibilityLiveRegion="polite" style={{ minHeight: 20 }}>
            {copied ? (
              <Text style={{ color: t.muted, fontSize: 13, fontWeight: "500", lineHeight: 20 }}>{copied === "code" ? "Code copied." : "Message copied."}</Text>
            ) : null}
            {failed ? (
              <Text style={{ color: t.mode === "dark" ? "#fecaca" : "#b91c1c", fontSize: 13, fontWeight: "600", lineHeight: 20 }}>
                {failed === "code" ? "Couldn't copy the code. Select it above and copy it yourself." : "Couldn't copy the message. Select it below and copy it yourself."}
              </Text>
            ) : null}
          </View>
          {failed === "message" ? (
            <View style={{ borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.input, padding: 14 }}>
              <Text selectable style={{ color: t.text, fontSize: 14, lineHeight: 21 }}>{shareMessage}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ color: t.text, fontWeight: "600", lineHeight: 20 }}>This code can't be shown again after you leave this page.</Text>
          <Text style={{ color: t.muted, fontWeight: "500", lineHeight: 20 }}>If it gets lost, you can create a new one from Pending invitations. Share it privately, and only with the person you're inviting.</Text>
        </View>

        <View style={{ flexDirection: narrow ? "column" : "row", justifyContent: "flex-end" }}>
          <ActionButton secondary icon="checkmark-done-outline" label="Done" onPress={onDone} t={t} />
        </View>
      </View>
    </Panel>
  );
}
