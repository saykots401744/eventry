import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// Uses getSession() (local JWT decode) instead of getUser() (network call to Supabase Auth).
// Safe because middleware already validates the session via getUser() on every request.
// React cache() deduplicates within a single render tree so layout + page share one call.
export const getAuthUser = cache(async () => {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user ?? null;
});
