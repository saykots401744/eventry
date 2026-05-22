export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { QrCode } from "lucide-react";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  if (!user) redirect("/auth/login?redirect=/staff/checkin");

  // Verify org membership (any role can check in)
  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("user_id", user.id)
    .limit(1)
    .single();

  if (!membership) redirect("/auth/login");

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 border-b flex items-center px-4 gap-3">
        <QrCode className="h-5 w-5 text-primary" />
        <span className="font-semibold">Check-In</span>
        <Link href="/staff/checkin" className="ml-auto text-sm text-muted-foreground hover:text-foreground">
          Events
        </Link>
      </header>
      <main>{children}</main>
    </div>
  );
}
