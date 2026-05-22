"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, CheckCircle2, Clock, XCircle, ArrowRight, Building2 } from "lucide-react";

interface Application {
  id: string;
  org_name: string;
  org_description: string | null;
  why_organize: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  created_at: string;
}

export default function BecomeOrganizerPage() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<Application | null>(null);

  // Form
  const [orgName, setOrgName] = useState("");
  const [orgDescription, setOrgDescription] = useState("");
  const [whyOrganize, setWhyOrganize] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/auth/login"); return; }

      // Check profile role — if already organizer, send them to dashboard
      const { data: profile } = await supabase
        .from("profiles").select("role").eq("id", user.id).single();
      if (profile?.role === "organizer") {
        router.push("/organizer/dashboard");
        return;
      }

      // Fetch latest application (pending or rejected — not approved since that changes role)
      const { data } = await supabase
        .from("organizer_applications")
        .select("id, org_name, org_description, why_organize, status, rejection_reason, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      setApplication(data);
      setLoading(false);
    }
    load();
  }, [supabase, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim()) return;
    setSubmitting(true);
    setError(null);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Delete any previous rejected application before re-applying
    if (application?.status === "rejected") {
      await supabase.from("organizer_applications").delete().eq("id", application.id);
    }

    const { error: insertError } = await supabase.from("organizer_applications").insert({
      user_id: user.id,
      org_name: orgName.trim(),
      org_description: orgDescription.trim() || null,
      why_organize: whyOrganize.trim() || null,
    });

    if (insertError) {
      setError(insertError.message);
      setSubmitting(false);
      return;
    }

    // Reload
    const { data } = await supabase
      .from("organizer_applications")
      .select("id, org_name, org_description, why_organize, status, rejection_reason, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    setApplication(data);
    setSubmitting(false);
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Pending state
  if (application?.status === "pending") {
    return (
      <div className="max-w-lg mx-auto py-16 px-4 text-center space-y-6">
        <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-amber-100 dark:bg-amber-900/30 mx-auto">
          <Clock className="h-8 w-8 text-amber-600 dark:text-amber-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Application Under Review</h1>
          <p className="text-muted-foreground mt-2">
            Your application for <strong>{application.org_name}</strong> has been submitted and is
            being reviewed. We'll update your account once a decision is made.
          </p>
        </div>
        <Card className="text-left">
          <CardContent className="pt-4 space-y-2 text-sm">
            <div><span className="text-muted-foreground">Organization:</span> {application.org_name}</div>
            {application.org_description && (
              <div><span className="text-muted-foreground">Description:</span> {application.org_description}</div>
            )}
            <div>
              <span className="text-muted-foreground">Submitted:</span>{" "}
              {new Date(application.created_at).toLocaleDateString()}
            </div>
          </CardContent>
        </Card>
        <Button variant="outline" asChild>
          <Link href="/attendee/dashboard">Back to My Events</Link>
        </Button>
      </div>
    );
  }

  // Show form (no application or rejected)
  const isReapply = application?.status === "rejected";

  return (
    <div className="max-w-lg mx-auto py-10 px-4 space-y-8">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-primary/10 mx-auto">
          <Building2 className="h-7 w-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold">Become an Organizer</h1>
        <p className="text-muted-foreground text-sm">
          Host events and sell tickets on Eventry. Tell us a bit about what you're planning.
        </p>
      </div>

      {/* Rejection notice */}
      {isReapply && application.rejection_reason && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex gap-3">
          <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-sm text-destructive">Previous application was rejected</p>
            <p className="text-sm text-muted-foreground mt-1">{application.rejection_reason}</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{isReapply ? "Apply Again" : "Your Application"}</CardTitle>
          <CardDescription>This will be reviewed by our team before you get access.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="org_name">Organization / Event Brand Name *</Label>
              <Input
                id="org_name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Acme Events, TechConf, Riverside Music"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="org_description">What kind of events will you run?</Label>
              <Textarea
                id="org_description"
                value={orgDescription}
                onChange={(e) => setOrgDescription(e.target.value)}
                placeholder="e.g. Tech meetups, music festivals, corporate workshops..."
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="why_organize">Anything else you'd like us to know?</Label>
              <Textarea
                id="why_organize"
                value={whyOrganize}
                onChange={(e) => setWhyOrganize(e.target.value)}
                placeholder="Your experience, expected audience size, upcoming events..."
                rows={3}
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</>
                : <>{isReapply ? "Re-submit Application" : "Submit Application"} <ArrowRight className="ml-2 h-4 w-4" /></>
              }
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        Applications are usually reviewed within 24 hours.{" "}
        <Link href="/attendee/dashboard" className="underline underline-offset-2">Back to dashboard</Link>
      </p>
    </div>
  );
}
