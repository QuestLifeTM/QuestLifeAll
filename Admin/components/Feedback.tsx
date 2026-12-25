import { Ionicons } from "@expo/vector-icons";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Alert, AlertButton, Modal, Platform, Pressable, Text, View } from "react-native";
import { adminThemes } from "@/components/theme";
import { MotionFrame, useReducedMotionPreference } from "@/components/admin/motion";

type Notice = { id: number; text: string; tone: "success" | "error" };
type Dialog = { title: string; body?: string; buttons?: AlertButton[] };
type Feedback = { notify: (text: string, tone?: Notice["tone"]) => void; alert: (title: string, body?: string, buttons?: AlertButton[]) => void };
const Context = createContext<Feedback>({ notify: () => {}, alert: Alert.alert });
export const useFeedback = () => useContext(Context);
const t = adminThemes.dark;

function Toast({ item, dismiss }: { item: Notice; dismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const reduced = useReducedMotionPreference();
  const close = useCallback(() => setLeaving(true), []);
  useEffect(() => {
    if (item.tone === "error" || paused || leaving) return;
    const timer = setTimeout(close, 5500);
    return () => clearTimeout(timer);
  }, [item.tone, paused, leaving, close]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => dismiss(item.id), reduced ? 0 : 140);
    return () => clearTimeout(timer);
  }, [leaving, dismiss, item.id, reduced]);
  return <View {...{ dataSet: { toast: leaving ? "exit" : "enter" }, onMouseEnter: () => setPaused(true), onMouseLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) }} accessibilityLiveRegion={item.tone === "error" ? "assertive" : "polite"} style={{ borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: t.cardAlt, boxShadow: "0 12px 40px rgba(0,0,0,0.25)", padding: 16, gap: 12, flexDirection: "row", alignItems: "flex-start" }}>
    <Ionicons name={item.tone === "error" ? "alert-circle-outline" : "checkmark-circle-outline"} size={20} color={item.tone === "error" ? "#F07882" : "#49C99B"} />
    <View style={{ flex: 1, gap: 4 }}><Text style={{ color: t.text, fontSize: 13, fontWeight: "600" }}>{item.tone === "error" ? "Action needs attention" : "All set"}</Text><Text style={{ color: t.muted, fontSize: 13, lineHeight: 20 }}>{item.text}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss notification" onHoverIn={() => setPaused(true)} onHoverOut={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onPress={close} hitSlop={8} style={{ width: 44, height: 44, marginTop: -10, marginRight: -10, alignItems: "center", justifyContent: "center" }}><Ionicons name="close" color={t.muted} size={18} /></Pressable>
  </View>;
}

export function FeedbackProvider({ children }: PropsWithChildren) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [dialogs, setDialogs] = useState<Dialog[]>([]);
  const nextId = useRef(0);
  const reduced = useReducedMotionPreference();
  const notify = useCallback((text: string, tone: Notice["tone"] = "success") => setNotices(current => [...current.filter(item => item.text !== text), { id: ++nextId.current, text, tone }]), []);
  const dismiss = useCallback((id: number) => setNotices(current => current.filter(item => item.id !== id)), []);
  const alert = useCallback((title: string, body?: string, buttons?: AlertButton[]) => {
    if (Platform.OS !== "web") { Alert.alert(title, body, buttons); return; }
    setDialogs(current => [...current, { title, body, buttons }]);
  }, []);
  const dialog = dialogs[0];
  const closeDialog = () => setDialogs(current => current.slice(1));
  return <Context.Provider value={{ notify, alert }}>
    {children}
    <View pointerEvents="box-none" style={{ position: "absolute", top: 80, right: 20, left: 20, zIndex: 1000, alignItems: "flex-end" }}>
      <View pointerEvents="box-none" style={{ width: 390, maxWidth: "100%", gap: 10 }}>{notices.map(item => <Toast key={item.id} item={item} dismiss={dismiss} />)}</View>
    </View>
    <Modal visible={!!dialog} transparent animationType="none" onRequestClose={() => { const cancel = dialog?.buttons?.find(button => button.style === "cancel"); closeDialog(); cancel?.onPress?.(); }}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", alignItems: "center", padding: 20 }}>
        <MotionFrame motionKey={dialog?.title ?? "dialog"} reducedMotion={reduced} style={{ width: "100%", maxWidth: 440 }}>
          <View accessibilityViewIsModal accessibilityLabel={dialog?.title} style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: 16, padding: 24, gap: 20 }}>
            <View style={{ gap: 10 }}><Text accessibilityRole="header" style={{ color: t.text, fontSize: 20, fontWeight: "600" }}>{dialog?.title}</Text><Text style={{ color: t.muted, fontSize: 14, lineHeight: 22 }}>{dialog?.body}</Text></View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 10 }}>
              {(dialog?.buttons?.length ? dialog.buttons : [{ text: "OK" }]).map((button, index) => <Pressable key={index} accessibilityRole="button" onPress={() => { closeDialog(); Promise.resolve(button.onPress?.()).catch(error => notify(error instanceof Error ? error.message : "Unable to complete this action.", "error")); }} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: button.style === "destructive" ? "#F07882" : button.style === "cancel" ? t.cardAlt : t.accent, justifyContent: "center", opacity: pressed ? 0.8 : 1 })}><Text style={{ color: button.style === "cancel" ? t.text : t.onAccent, fontWeight: "600" }}>{button.text}</Text></Pressable>)}
            </View>
          </View>
        </MotionFrame>
      </View>
    </Modal>
  </Context.Provider>;
}
