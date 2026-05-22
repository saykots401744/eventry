"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, LayoutDashboard, QrCode, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

type Role = "super_admin" | "organizer" | "attendee" | "staff" | null;

export function OrganizerCTA() {
  const [role, setRole] = useState<Role | "loading">("loading");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { setRole(null); return; }
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      setRole((data?.role as Role) ?? null);
    });
  }, []);

  if (role === "loading") return null;

  if (role === "super_admin") {
    return (
      <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div>
          <p className="font-semibold">You&apos;re a super admin.</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage events, users, and the platform from your dashboard.
          </p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href="/admin/dashboard">
            <ShieldCheck className="mr-2 h-4 w-4" />
            Admin Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  if (role === "organizer") {
    return (
      <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div>
          <p className="font-semibold">Welcome back, organizer!</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Head to your dashboard to manage events and registrations.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/organizer/dashboard">
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Go to Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  if (role === "staff") {
    return (
      <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div>
          <p className="font-semibold">Ready to check people in?</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Open the scanner to start checking in attendees.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/staff/checkin">
            <QrCode className="mr-2 h-4 w-4" />
            Open Scanner
          </Link>
        </Button>
      </div>
    );
  }

  if (role === "attendee") {
    return (
      <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div>
          <p className="font-semibold">Want to host an event?</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Apply as an organizer and go live in minutes.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/attendee/become-organizer">
            Apply now <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
    );
  }

  // Not logged in
  return (
    <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
      <div>
        <p className="font-semibold">Want to host an event?</p>
        <p className="text-sm text-muted-foreground mt-0.5">
          Apply as an organizer and go live in minutes.
        </p>
      </div>
      <Button asChild className="shrink-0">
        <Link href="/auth/register">
          Get started <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
