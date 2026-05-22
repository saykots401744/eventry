export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { UserMenu } from "@/components/layout/UserMenu";
import { Calendar, Ticket } from "lucide-react";

export default async function AttendeeLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login?redirect=/attendee/dashboard");

  const supabase = createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 h-14 border-b bg-background flex items-center px-6 gap-4">
        <Link href="/" className="flex items-center gap-2 font-bold mr-4">
          <Calendar className="h-5 w-5 text-primary" />
          <span className="hidden sm:inline">Eventry</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/attendee/dashboard" className="text-muted-foreground hover:text-foreground flex items-center gap-1.5">
            <Calendar className="h-4 w-4" /> My Events
          </Link>
          <Link href="/attendee/tickets" className="text-muted-foreground hover:text-foreground flex items-center gap-1.5">
            <Ticket className="h-4 w-4" /> Tickets
          </Link>
        </nav>
        <div className="ml-auto">
          <UserMenu email={user.email ?? ""} role={profile?.role ?? null} />
        </div>
      </header>
      <main className="flex-1 container py-8">{children}</main>
    </div>
  );
}
