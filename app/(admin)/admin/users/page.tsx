export const dynamic = "force-dynamic";

import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils/cn";

const ROLE_STYLES: Record<string, string> = {
  super_admin: "bg-red-500/10 text-red-600 dark:text-red-400",
  organizer:   "bg-primary/10 text-primary",
  attendee:    "bg-granite/10 text-granite",
  staff:       "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

function Initials({ name, email }: { name: string | null; email: string }) {
  const text = name ?? email;
  const letters = text
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
      {letters || "?"}
    </div>
  );
}

export default async function AdminUsersPage() {
  const supabase = createAdminClient();

  const { data: users } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (users ?? []) as any[];

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-xl font-bold">Users</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{rows.length} registered accounts</p>
      </div>

      <div className="rounded-2xl border bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-zinc-50 dark:bg-zinc-900">
              <th className="text-left px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                User
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">
                Email
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Role
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">
                Joined
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Initials name={u.full_name} email={u.email} />
                    <p className="font-medium text-foreground truncate max-w-[180px]">
                      {u.full_name || <span className="text-muted-foreground italic">No name</span>}
                    </p>
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell truncate max-w-[220px]">
                  {u.email}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize",
                      ROLE_STYLES[u.role] ?? "bg-zinc-100 text-zinc-600"
                    )}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                  {new Date(u.created_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {rows.length === 0 && (
          <div className="text-center py-16 text-muted-foreground text-sm">
            No users found.
          </div>
        )}
      </div>
    </div>
  );
}
