import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { EventForm } from "@/components/events/EventForm";
import type { Metadata } from "next";
import type { Event } from "@/lib/supabase/types";

interface Props {
  params: Promise<{ eventId: string }>;
}

export const metadata: Metadata = { title: "Edit Event" };

export default async function EditEventPage({ params }: Props) {
  const { eventId } = await params;
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .is("deleted_at", null)
    .single();

  if (!event) notFound();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", event.organization_id)
    .eq("user_id", user.id)
    .single();

  if (!membership || !["owner", "admin", "member"].includes(membership.role)) {
    redirect("/organizer/dashboard");
  }

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
        <h1 className="text-2xl font-bold mb-6">Edit Event</h1>
        <EventForm organizationId={event.organization_id} event={event as Event} />
      </div>
  );
}
