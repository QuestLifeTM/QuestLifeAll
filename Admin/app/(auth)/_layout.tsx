import { Stack } from "expo-router";

// The root layout decides where signed-in people go.
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
