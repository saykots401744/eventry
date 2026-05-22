import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

// cookies() returns a Promise in Next.js 15. We store the Promise and await it
// lazily inside the cookie methods so createClient() stays synchronous (no cascade
// of "await createClient()" needed across every call site).
export function createClient() {
  const cookieStorePromise = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder",
    {
      cookies: {
        async getAll() {
          return (await cookieStorePromise).getAll();
        },
        async setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            const store = await cookieStorePromise;
            cookiesToSet.forEach(({ name, value, options }) =>
              store.set(name, value, options)
            );
          } catch {
            // Server Component — cookies are read-only; middleware handles refresh
          }
        },
      },
    }
  );
}
