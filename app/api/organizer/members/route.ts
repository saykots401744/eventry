import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ROLE_PRIORITY: Record<string, number> = {
  attendee: 0,
  staff: 1,
  organizer: 2,
  super_admin: 3,
};

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { target_user_id, org_id, role } = await req.json();
  if (!target_user_id || !org_id || !role) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  // Verify requester is owner/admin of this org
  const { data: myMembership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", org_id)
    .eq("user_id", user.id)
    .single();

  if (!myMembership || !["owner", "admin"].includes(myMembership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();

  // Insert org membership
  const { error: insertError } = await admin
    .from("organization_members")
    .insert({ organization_id: org_id, user_id: target_user_id, role });

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Determine the profile role this org role maps to
  const targetProfileRole = role === "staff" ? "staff" : "organizer";

  // Get the target user's current profile role
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", target_user_id)
    .single();

  const currentPriority = ROLE_PRIORITY[targetProfile?.role ?? "attendee"] ?? 0;
  const newPriority = ROLE_PRIORITY[targetProfileRole] ?? 0;

  // Only upgrade — never downgrade an organizer to staff, never touch super_admin
  if (newPriority > currentPriority) {
    await admin
      .from("profiles")
      .update({ role: targetProfileRole })
      .eq("id", target_user_id);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { member_id, org_id } = await req.json();
  if (!member_id || !org_id) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  // Verify requester is owner/admin of this org
  const { data: myMembership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", org_id)
    .eq("user_id", user.id)
    .single();

  if (!myMembership || !["owner", "admin"].includes(myMembership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();

  // Get the member being removed before deleting
  const { data: removedMember } = await admin
    .from("organization_members")
    .select("user_id, role")
    .eq("id", member_id)
    .single();

  const { error } = await admin
    .from("organization_members")
    .delete()
    .eq("id", member_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Check if they're still in any other org — if not, revert profile role to attendee
  if (removedMember) {
    const { count } = await admin
      .from("organization_members")
      .select("*", { count: "exact", head: true })
      .eq("user_id", removedMember.user_id);

    if ((count ?? 0) === 0) {
      // No more org memberships — revert to attendee
      await admin
        .from("profiles")
        .update({ role: "attendee" })
        .eq("id", removedMember.user_id)
        .neq("role", "super_admin");
    }
  }

  return NextResponse.json({ ok: true });
}
