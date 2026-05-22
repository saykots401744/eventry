"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, UserPlus, Trash2, ShieldCheck, Users } from "lucide-react";

type Role = "owner" | "admin" | "member" | "staff";

interface Member {
  id: string;
  user_id: string;
  role: Role;
  created_at: string;
  profiles: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
  };
}

const ROLE_ORDER: Role[] = ["owner", "admin", "member", "staff"];

const roleColors: Record<Role, string> = {
  owner: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  admin: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  member: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  staff: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const roleDescriptions: Record<Role, string> = {
  owner: "Full access including billing",
  admin: "Manage events, members & settings",
  member: "Create and manage events",
  staff: "Check-in scanner only",
};

export default function TeamPage() {
  const supabase = createClient();

  const [members, setMembers] = useState<Member[]>([]);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("member");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  // Remove confirmation
  const [removingMember, setRemovingMember] = useState<Member | null>(null);
  const [removing, setRemoving] = useState(false);

  // Role change
  const [changingRoleFor, setChangingRoleFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setCurrentUserId(user.id);

    const { data: membership } = await supabase
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", user.id)
      .in("role", ["owner", "admin", "member", "staff"])
      .limit(1)
      .single();

    if (!membership) { setLoading(false); return; }
    setOrgId(membership.organization_id);
    setCurrentRole(membership.role as Role);

    const { data } = await supabase
      .from("organization_members")
      .select("id, user_id, role, created_at, profiles(full_name, email, avatar_url)")
      .eq("organization_id", membership.organization_id)
      .order("created_at", { ascending: true });

    setMembers((data as unknown as Member[]) ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { load(); }, [load]);

  const canManage = currentRole === "owner" || currentRole === "admin";

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!orgId || !inviteEmail.trim()) return;
    setInviting(true);
    setInviteError(null);
    setInviteSuccess(null);

    // Look up user by email via API route (uses admin client to bypass RLS on profiles)
    const res = await fetch(
      `/api/organizer/members/lookup?email=${encodeURIComponent(inviteEmail.trim())}`,
    );
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setInviteError("No account found with that email. Ask them to sign up first.");
      } else {
        setInviteError(json.error ?? "Failed to look up user.");
      }
      setInviting(false);
      return;
    }
    const profile = await res.json();

    // Check they're not already a member
    const alreadyMember = members.some((m) => m.user_id === profile.id);
    if (alreadyMember) {
      setInviteError("This person is already a member of your organization.");
      setInviting(false);
      return;
    }

    const addRes = await fetch("/api/organizer/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_user_id: profile.id, org_id: orgId, role: inviteRole }),
    });

    if (!addRes.ok) {
      const json = await addRes.json().catch(() => ({}));
      setInviteError(json.error ?? "Failed to add member.");
    } else {
      setInviteSuccess(`${profile.full_name || profile.email} was added as ${inviteRole}.`);
      setInviteEmail("");
      load();
    }
    setInviting(false);
  }

  async function handleRoleChange(memberId: string, newRole: Role) {
    setChangingRoleFor(memberId);
    const { error } = await supabase
      .from("organization_members")
      .update({ role: newRole })
      .eq("id", memberId);
    setChangingRoleFor(null);
    if (error) {
      setInviteError(`Failed to update role: ${error.message}`);
    } else {
      load();
    }
  }

  async function handleRemove() {
    if (!removingMember || !orgId) return;
    setRemoving(true);
    const res = await fetch("/api/organizer/members", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_id: removingMember.id, org_id: orgId }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setInviteError(json.error ?? "Failed to remove member.");
    }
    setRemoving(false);
    setRemovingMember(null);
    load();
  }

  if (loading) {
    return (
      <div className="p-8 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Team</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage who has access to your organization and what they can do.
        </p>
      </div>

      {/* Role legend */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" /> Role Permissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-3">
            {ROLE_ORDER.map((r) => (
              <div key={r} className="flex items-start gap-3">
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${roleColors[r]}`}>
                  {r}
                </span>
                <span className="text-sm text-muted-foreground">{roleDescriptions[r]}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Invite form */}
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" /> Add a Team Member
            </CardTitle>
            <CardDescription>
              They must already have an Eventry account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="space-y-4">
              <div className="flex gap-3 flex-wrap">
                <div className="flex-1 min-w-[220px] space-y-1">
                  <Label htmlFor="invite-email">Email address</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="colleague@example.com"
                    value={inviteEmail}
                    onChange={(e) => { setInviteEmail(e.target.value); setInviteError(null); setInviteSuccess(null); }}
                    required
                  />
                </div>
                <div className="w-36 space-y-1">
                  <Label>Role</Label>
                  <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as Role)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currentRole === "owner" && <SelectItem value="admin">Admin</SelectItem>}
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="staff">Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {inviteError && (
                <p className="text-sm text-destructive">{inviteError}</p>
              )}
              {inviteSuccess && (
                <p className="text-sm text-green-600 dark:text-green-400">{inviteSuccess}</p>
              )}

              <Button type="submit" disabled={inviting}>
                {inviting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
                Add Member
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Member list */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Users className="h-4 w-4" />
          {members.length} {members.length === 1 ? "member" : "members"}
        </div>

        {members.map((m) => {
          const isSelf = m.user_id === currentUserId;
          const isOwner = m.role === "owner";
          const canEditThis = canManage && !isOwner;
          const isChanging = changingRoleFor === m.id;
          const initials = (m.profiles.full_name || m.profiles.email)
            .split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);

          return (
            <div
              key={m.id}
              className="flex items-center gap-4 p-4 rounded-lg border bg-card"
            >
              {/* Avatar */}
              {m.profiles.avatar_url ? (
                <img
                  src={m.profiles.avatar_url}
                  alt={m.profiles.full_name || m.profiles.email}
                  className="h-10 w-10 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                  {initials}
                </div>
              )}

              {/* Name + email */}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">
                  {m.profiles.full_name || m.profiles.email}
                  {isSelf && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                </p>
                {m.profiles.full_name && (
                  <p className="text-xs text-muted-foreground truncate">{m.profiles.email}</p>
                )}
              </div>

              {/* Role */}
              <div className="shrink-0">
                {canEditThis ? (
                  <div className="relative">
                    {isChanging && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    )}
                    <Select
                      value={m.role}
                      onValueChange={(v) => handleRoleChange(m.id, v as Role)}
                      disabled={isChanging}
                    >
                      <SelectTrigger className={`w-28 h-8 text-xs ${isChanging ? "opacity-0" : ""}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {currentRole === "owner" && <SelectItem value="admin">Admin</SelectItem>}
                        <SelectItem value="member">Member</SelectItem>
                        <SelectItem value="staff">Staff</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${roleColors[m.role]}`}>
                    {m.role}
                  </span>
                )}
              </div>

              {/* Remove */}
              {canEditThis && !isSelf && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                  onClick={() => setRemovingMember(m)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              {(!canEditThis || isSelf) && <div className="h-8 w-8 shrink-0" />}
            </div>
          );
        })}
      </div>

      {/* Remove confirmation dialog */}
      <Dialog open={!!removingMember} onOpenChange={(o) => { if (!o) setRemovingMember(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove team member?</DialogTitle>
            <DialogDescription>
              {removingMember && (
                <>
                  <strong>{removingMember.profiles.full_name || removingMember.profiles.email}</strong> will
                  lose access to this organization immediately. You can add them back at any time.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemovingMember(null)} disabled={removing}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRemove}
              disabled={removing}
            >
              {removing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
