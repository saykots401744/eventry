import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { EventForm } from "@/components/events/EventForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create Event" };

export default async function NewEventPage() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .in("role", ["owner", "admin", "member"])
    .limit(1)
    .single();

  if (!membership) redirect("/organizer/organization/settings");

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="text-2xl font-bold mb-6">Create New Event</h1>
      <EventForm organizationId={membership.organization_id} />
    </div>
  );
}
