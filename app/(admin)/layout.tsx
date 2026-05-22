export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UserMenu } from "@/components/layout/UserMenu";
import { AdminSideNav } from "@/components/admin/AdminSideNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "super_admin") redirect("/attendee/dashboard");

  return (
    <div className="flex h-screen overflow-hidden">
      <AdminSideNav />

      <div className="flex flex-col flex-1 overflow-hidden bg-zinc-50 dark:bg-zinc-900">
        {/* Top bar */}
        <header className="h-14 shrink-0 border-b bg-white dark:bg-zinc-950 flex items-center px-6 gap-4">
          <div className="ml-auto">
            <UserMenu email={user.email ?? ""} role="super_admin" />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
