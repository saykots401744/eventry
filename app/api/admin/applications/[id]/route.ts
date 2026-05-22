import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthUser } from "@/lib/supabase/session";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Verify caller is super_admin
  const supabase = createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { action, rejection_reason } = body as {
    action: "approve" | "reject";
    rejection_reason?: string;
  };

  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Fetch the application
  const { data: application } = await admin
    .from("organizer_applications")
    .select("id, user_id, status")
    .eq("id", id)
    .single();

  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  if (application.status !== "pending") {
    return NextResponse.json({ error: "Application already reviewed" }, { status: 409 });
  }

  if (action === "approve") {
    // Upgrade profile role to organizer
    const { error: roleError } = await admin
      .from("profiles")
      .update({ role: "organizer" })
      .eq("id", application.user_id);

    if (roleError) {
      return NextResponse.json({ error: roleError.message }, { status: 500 });
    }

    await admin
      .from("organizer_applications")
      .update({ status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq("id", id);
  } else {
    await admin
      .from("organizer_applications")
      .update({
        status: "rejected",
        rejection_reason: rejection_reason || null,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);
  }

  return NextResponse.json({ success: true });
}
