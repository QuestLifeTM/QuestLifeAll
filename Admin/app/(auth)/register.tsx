import { Href, Redirect } from "expo-router";

// Accounts are only created by accepting an invitation.
export default function RegisterScreen() {
  return <Redirect href={"/invite" as Href} />;
}
