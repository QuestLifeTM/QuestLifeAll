import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";

import { AuthInput, PrimaryButton } from "@/components/auth/AuthControls";
import { usernameMessages } from "@/components/onboarding/errors";
import { useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, LiveField, StepHeader } from "@/components/onboarding/parts";
import { isUsername } from "@/components/onboarding/validation";
import { radius, T } from "@/components/theme";
import { useAuth } from "@/contexts/AuthContext";
import { OnboardingError, saveOnboardingProfile } from "@/services/auth/onboardingService";
import { OnboardingProfile, SaveProfileResult, UsernameError } from "@/types/onboarding";

const AUTOSAVE_DELAY = 800;
const BIO_LIMIT = 500;

/** The username the server rejected, so the error clears as soon as it is changed. */
export type UsernameIssue = { error: UsernameError; username: string };

type ProfileStepProps = {
  editing: boolean;
  initialIssue: UsernameIssue | null;
  onSaved: () => void;
  profile: OnboardingProfile;
};

type SaveStatus = "idle" | "saving" | "saved" | "failed";

const saveLabels: Record<SaveStatus, string> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  failed: "Not saved yet",
};

export function ProfileStep({ editing, initialIssue, onSaved, profile }: ProfileStepProps) {
  const { refreshAdminState } = useAuth();
  const { width } = useWindowDimensions();
  const sideBySide = width >= 560;
  const [values, setValues] = useState(() => ({
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    username: profile.username ?? "",
    bio: profile.bio ?? "",
  }));
  const [attempted, setAttempted] = useState(false);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [issue, setIssue] = useState(initialIssue);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [bioFocused, setBioFocused] = useState(false);
  const { busy, error, run, setError } = useSubmit();

  const latest = useRef(values);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastRequest = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Saves one at a time so the server never applies an older draft last. Resolves to null once superseded. */
  function save(submit: boolean): Promise<SaveProfileResult | null> {
    const request = ++lastRequest.current;
    const { bio, firstName, lastName, username } = latest.current;
    const draft = { bio: bio.trim(), firstName: firstName.trim(), lastName: lastName.trim(), username: username.trim() };
    const result = queue.current.then(async () => {
      if (request !== lastRequest.current) return null;
      try {
        const saved = await saveOnboardingProfile(draft, submit);
        if (request !== lastRequest.current) return null;
        setIssue(saved.errors.username ? { error: saved.errors.username, username: draft.username } : null);
        return saved;
      } catch (failure) {
        if (request !== lastRequest.current) return null;
        throw failure;
      }
    });
    queue.current = result.catch(() => undefined);
    return result;
  }

  async function autosave() {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    setSaveStatus("saving");
    try {
      if (await save(false)) setSaveStatus("saved");
    } catch (failure) {
      dirty.current = true;
      setSaveStatus("failed");
      if (failure instanceof OnboardingError && failure.code === "step_not_available") {
        await refreshAdminState().catch(() => undefined);
      }
    }
  }

  function change(patch: Partial<typeof values>) {
    latest.current = { ...latest.current, ...patch };
    dirty.current = true;
    setValues(latest.current);
    setError(null);
    setSaveStatus("idle");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void autosave(); }, AUTOSAVE_DELAY);
  }

  const username = values.username.trim();
  const usernameError: UsernameError | null = !username
    ? attempted ? "required" : null
    : !isUsername(username)
      ? attempted || usernameTouched || username.length > 20 || /[^A-Za-z0-9_]/.test(username) ? "format" : null
      : issue?.username === username ? issue.error : null;
  const firstNameError = attempted && !values.firstName.trim() ? "Enter your first name." : undefined;
  const lastNameError = attempted && !values.lastName.trim() ? "Enter your last name." : undefined;

  function submit() {
    setAttempted(true);
    if (!values.firstName.trim() || !values.lastName.trim() || !isUsername(username)) return;
    void run(async () => {
      clearTimeout(timer.current);
      dirty.current = false;
      setSaveStatus("idle");
      try {
        const result = await save(true);
        if (!result) return;
        if (Object.keys(result.errors).length > 0) {
          if (!result.errors.username) setError("Check your name and try again.");
          return;
        }
        await refreshAdminState(result.state);
        onSaved();
      } catch (failure) {
        dirty.current = true;
        throw failure;
      }
    });
  }

  return (
    <>
      <StepHeader icon="person-outline" title={editing ? "Edit your profile" : "Tell us who you are"}>
        This is how you'll appear to the rest of the team.
      </StepHeader>
      <View style={styles.form}>
        <View style={[styles.names, sideBySide ? styles.namesWide : null]}>
          <View style={sideBySide ? styles.name : null}>
            <LiveField>
              <AuthInput autoCapitalize="words" autoComplete="given-name" editable={!busy} error={firstNameError} icon="person-outline" label="First name" maxLength={80} onBlur={() => { void autosave(); }} onChangeText={(firstName) => change({ firstName })} onSubmitEditing={submit} style={styles.shrink} value={values.firstName} />
            </LiveField>
          </View>
          <View style={sideBySide ? styles.name : null}>
            <LiveField>
              <AuthInput autoCapitalize="words" autoComplete="family-name" editable={!busy} error={lastNameError} icon="person-outline" label="Last name" maxLength={80} onBlur={() => { void autosave(); }} onChangeText={(lastName) => change({ lastName })} onSubmitEditing={submit} style={styles.shrink} value={values.lastName} />
            </LiveField>
          </View>
        </View>
        <View style={styles.username}>
          <LiveField>
            <AuthInput autoComplete="username" editable={!busy} error={usernameError ? usernameMessages[usernameError] : undefined} icon="at-outline" label="Username" onBlur={() => { setUsernameTouched(true); void autosave(); }} onChangeText={(next) => change({ username: next })} onSubmitEditing={submit} spellCheck={false} style={styles.shrink} value={values.username} />
          </LiveField>
          {usernameError ? null : <Text style={styles.hint}>3-20 letters, numbers or underscores.</Text>}
        </View>
        <View style={styles.bioWrap}>
          <View style={styles.bioLabels}>
            <Text style={styles.label}>Bio <Text style={styles.optional}>(optional)</Text></Text>
            <Text style={styles.hint}>{values.bio.length}/{BIO_LIMIT}</Text>
          </View>
          <TextInput
            accessibilityLabel="Bio, optional"
            editable={!busy}
            maxLength={BIO_LIMIT}
            multiline
            onBlur={() => { setBioFocused(false); void autosave(); }}
            onChangeText={(bio) => change({ bio })}
            onFocus={() => setBioFocused(true)}
            placeholder="A line or two about you"
            placeholderTextColor={T.muted}
            selectionColor={T.blue}
            style={[styles.bio, bioFocused ? styles.bioFocused : null]}
            value={values.bio}
          />
        </View>
        <InlineMessage message={error} />
        <PrimaryButton disabled={busy} loading={busy} onPress={submit} title={busy ? "Saving…" : "Continue"} />
        <Text style={styles.saveNote}>{saveLabels[saveStatus]}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  names: { gap: 20 },
  namesWide: { flexDirection: "row", gap: 12 },
  name: { flex: 1, minWidth: 0 },
  shrink: { minWidth: 0 },
  username: { gap: 6 },
  hint: { color: T.muted, fontSize: 12, paddingHorizontal: 4 },
  bioWrap: { gap: 6 },
  bioLabels: { flexDirection: "row", justifyContent: "space-between" },
  label: { color: T.dark, fontSize: 12, fontWeight: "600", paddingHorizontal: 4 },
  optional: { color: T.muted, fontWeight: "400" },
  bio: { minHeight: 104, borderRadius: radius.md, borderWidth: 1, borderColor: T.border, backgroundColor: T.input, color: T.dark, fontSize: 15, lineHeight: 22, padding: 14, textAlignVertical: "top" },
  bioFocused: { borderColor: T.blue },
  saveNote: { color: T.muted, fontSize: 12, minHeight: 16, marginTop: -8, textAlign: "center" },
});
