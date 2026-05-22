export const dynamic = "force-dynamic";

import { createAdminClient } from "@/lib/supabase/admin";
import { CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export default async function AdminOrganizationsPage() {
  const supabase = createAdminClient();

  const { data: orgs } = await supabase
    .from("organizations")
    .select(
      "id, name, slug, paypal_charges_enabled, paypal_payouts_enabled, platform_fee_percent, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (orgs ?? []) as any[];

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-xl font-bold">Organizations</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{rows.length} organizations</p>
      </div>

      <div className="rounded-2xl border bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-zinc-50 dark:bg-zinc-900">
              <th className="text-left px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Organization
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">
                Slug
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                PayPal
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">
                Fee
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">
                Created
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((org) => (
              <tr key={org.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-5 py-3.5">
                  <p className="font-medium text-foreground">{org.name}</p>
                </td>
                <td className="px-4 py-3.5 text-muted-foreground hidden sm:table-cell font-mono text-xs">
                  /{org.slug}
                </td>
                <td className="px-4 py-3.5">
                  {org.paypal_charges_enabled ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" />
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Clock className="h-3 w-3" />
                      Pending
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-muted-foreground hidden md:table-cell">
                  {org.platform_fee_percent}%
                </td>
                <td className="px-4 py-3.5 text-muted-foreground hidden lg:table-cell whitespace-nowrap">
                  {new Date(org.created_at).toLocaleDateString("en-US", {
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
            No organizations found.
          </div>
        )}
      </div>
    </div>
  );
}
