"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface Application {
  id: string;
  org_name: string;
  org_description: string | null;
  why_organize: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  profiles: { full_name: string | null; email: string };
}

const STATUS: Record<Application["status"], { label: string; icon: React.ElementType; classes: string }> = {
  pending:  { label: "Pending",  icon: Clock,         classes: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  approved: { label: "Approved", icon: CheckCircle2,  classes: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  rejected: { label: "Rejected", icon: XCircle,       classes: "bg-red-500/10 text-red-600 dark:text-red-400" },
};

export default function AdminApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState<Application | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/applications");
    const data: Application[] = res.ok ? await res.json() : [];

    const sorted = data.sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    setApplications(sorted);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleApprove(app: Application) {
    setActing(app.id);
    await fetch(`/api/admin/applications/${app.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    });
    setActing(null);
    load();
  }

  async function handleReject() {
    if (!rejectTarget) return;
    setActing(rejectTarget.id);
    await fetch(`/api/admin/applications/${rejectTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reject",
        rejection_reason: rejectionReason.trim() || null,
      }),
    });
    setActing(null);
    setRejectTarget(null);
    setRejectionReason("");
    load();
  }

  const pending = applications.filter((a) => a.status === "pending");
  const reviewed = applications.filter((a) => a.status !== "pending");

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold">Organizer Applications</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {pending.length} pending · {reviewed.length} reviewed
        </p>
      </div>

      {applications.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl border bg-white dark:bg-zinc-950 text-muted-foreground">
          <User className="h-10 w-10 mb-3 opacity-30" />
          <p className="text-sm">No applications yet.</p>
        </div>
      )}

      {pending.length > 0 && (
        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Pending Review
          </p>
          {pending.map((app) => (
            <AppCard
              key={app.id}
              app={app}
              acting={acting === app.id}
              onApprove={() => handleApprove(app)}
              onReject={() => { setRejectTarget(app); setRejectionReason(""); }}
            />
          ))}
        </section>
      )}

      {reviewed.length > 0 && (
        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Reviewed
          </p>
          {reviewed.map((app) => (
            <AppCard key={app.id} app={app} acting={false} />
          ))}
        </section>
      )}

      <Dialog open={!!rejectTarget} onOpenChange={(o) => { if (!o) setRejectTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Application</DialogTitle>
            <DialogDescription>
              Optionally provide a reason that will be shown to the applicant.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="e.g. Insufficient information. Please include more details about your planned events."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={!!acting}>
              {acting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AppCard({
  app,
  acting,
  onApprove,
  onReject,
}: {
  app: Application;
  acting: boolean;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const cfg = STATUS[app.status];
  const Icon = cfg.icon;

  return (
    <div className="rounded-2xl border bg-white dark:bg-zinc-950 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 p-5 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-foreground">{app.org_name}</p>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium",
                  cfg.classes
                )}
              >
                <Icon className="h-3 w-3" />
                {cfg.label}
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              {app.profiles.full_name && (
                <span className="font-medium text-foreground">{app.profiles.full_name} · </span>
              )}
              {app.profiles.email}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Applied {new Date(app.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
        </div>

        {app.status === "pending" && onApprove && onReject && (
          <div className="flex gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="text-destructive border-destructive/30 hover:bg-destructive/5 hover:border-destructive/50"
              onClick={onReject}
              disabled={acting}
            >
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
              Reject
            </Button>
            <Button size="sm" onClick={onApprove} disabled={acting}>
              {acting
                ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                : <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />}
              Approve
            </Button>
          </div>
        )}
      </div>

      {/* Body */}
      {(app.org_description || app.why_organize || (app.status === "rejected" && app.rejection_reason)) && (
        <div className="border-t px-5 py-4 space-y-3 bg-zinc-50 dark:bg-zinc-900/50">
          {app.org_description && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">
                About
              </p>
              <p className="text-sm text-foreground">{app.org_description}</p>
            </div>
          )}
          {app.why_organize && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">
                Additional info
              </p>
              <p className="text-sm text-foreground">{app.why_organize}</p>
            </div>
          )}
          {app.status === "rejected" && app.rejection_reason && (
            <div className="rounded-xl bg-red-500/5 border border-red-500/15 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-red-500 mb-1">
                Rejection reason
              </p>
              <p className="text-sm text-muted-foreground">{app.rejection_reason}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
