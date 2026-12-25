import { Profile } from "@/types/profile";
import { SUPABASE_CONFIG_ERROR } from "@/lib/env";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export async function upsertOwnProfile(input: {
  email: string;
  id: string;
  displayName?: string | null;
}) {
  if (!isSupabaseConfigured) {
    throw new Error(SUPABASE_CONFIG_ERROR);
  }

  // Create missing profiles without attempting to update the immutable owner ID.
  const fields = { display_name: input.displayName ?? null, email: input.email };
  const { error: insertError } = await supabase.from("profiles").upsert(
    { ...fields, id: input.id },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (insertError) throw insertError;

  const { data, error } = await supabase
    .from("profiles")
    .update(fields)
    .eq("id", input.id)
    .select()
    .single<Profile>();

  if (error) {
    throw error;
  }

  return data;
}
