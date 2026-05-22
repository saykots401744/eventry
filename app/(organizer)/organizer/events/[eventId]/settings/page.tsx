"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface EventSettings {
  id: string;
  title: string;
  status: string;
  slug: string;
  capacity: number | null;
  waitlist_enabled: boolean;
  is_virtual: boolean;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
}

const STATUS_TRANSITIONS: Record<string, { next: string; label: string; variant: "default" | "destructive" | "outline" }[]> = {
  draft: [{ next: "published", label: "Publish Event", variant: "default" }],
  published: [
    { next: "completed", label: "Mark as Completed", variant: "outline" },
    { next: "cancelled", label: "Cancel Event", variant: "destructive" },
  ],
  completed: [],
  cancelled: [],
};

export default function EventSettingsPage() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const supabase = createClient();

  const [event, setEvent] = useState<EventSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ next: string; label: string } | null>(null);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteInput, setDeleteInput] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function load() {
    const { data } = await supabase
      .from("events")
      .select(
        "id, title, status, slug, capacity, waitlist_enabled, is_virtual, registration_opens_at, registration_closes_at"
      )
      .eq("id", params.eventId)
      .single();
    setEvent(data ?? null);
    setLoading(false);
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleStatusChange(next: string) {
    if (!event) return;
    setSaving(true);
    await supabase.from("events").update({ status: next }).eq("id", event.id);
    setSaving(false);
    setConfirmAction(null);
    setConfirmTitle("");
    load();
  }

  async function handleSaveCapacity() {
    if (!event) return;
    setSaving(true);
    await supabase
      .from("events")
      .update({
        capacity: event.capacity,
        waitlist_enabled: event.waitlist_enabled,
        registration_opens_at: event.registration_opens_at,
        registration_closes_at: event.registration_closes_at,
      })
      .eq("id", event.id);
    setSaving(false);
  }

  async function handleDelete() {
    if (!event || deleteInput !== event.title) return;
    setDeleting(true);
    await supabase.from("events").update({ deleted_at: new Date().toISOString() }).eq("id", event.id);
    router.push("/organizer/events");
  }

  const transitions = event ? STATUS_TRANSITIONS[event.status] ?? [] : [];

  const statusColor: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    draft: "secondary",
    published: "default",
    completed: "outline",
    cancelled: "destructive",
  };

  return (
    <div className="flex-1 p-6 space-y-6 max-w-2xl">
        <h1 className="text-2xl font-bold">Event Settings</h1>

        {loading || !event ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Status */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <CardTitle className="text-base">Status</CardTitle>
                  <Badge variant={statusColor[event.status]}>{event.status}</Badge>
                </div>
                <CardDescription>Control event visibility and lifecycle.</CardDescription>
              </CardHeader>
              {transitions.length > 0 && (
                <CardContent className="flex gap-2 flex-wrap">
                  {transitions.map((t) => (
                    <Button
                      key={t.next}
                      variant={t.variant}
                      onClick={() => setConfirmAction(t)}
                      disabled={saving}
                    >
                      {t.label}
                    </Button>
                  ))}
                </CardContent>
              )}
            </Card>

            {/* Registration window */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Registration Window</CardTitle>
                <CardDescription>
                  Leave blank to allow registration at any time while the event is published.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="reg-opens">Opens At</Label>
                    <Input
                      id="reg-opens"
                      type="datetime-local"
                      value={event.registration_opens_at?.slice(0, 16) ?? ""}
                      onChange={(e) =>
                        setEvent((v) =>
                          v ? { ...v, registration_opens_at: e.target.value || null } : v
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="reg-closes">Closes At</Label>
                    <Input
                      id="reg-closes"
                      type="datetime-local"
                      value={event.registration_closes_at?.slice(0, 16) ?? ""}
                      onChange={(e) =>
                        setEvent((v) =>
                          v ? { ...v, registration_closes_at: e.target.value || null } : v
                        )
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="capacity">Capacity (leave blank for unlimited)</Label>
                  <Input
                    id="capacity"
                    type="number"
                    min={1}
                    value={event.capacity ?? ""}
                    onChange={(e) =>
                      setEvent((v) =>
                        v ? { ...v, capacity: e.target.value ? Number(e.target.value) : null } : v
                      )
                    }
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="waitlist"
                    className="h-4 w-4 accent-primary"
                    checked={event.waitlist_enabled}
                    onChange={(e) =>
                      setEvent((v) => (v ? { ...v, waitlist_enabled: e.target.checked } : v))
                    }
                  />
                  <Label htmlFor="waitlist" className="cursor-pointer">
                    Enable waitlist when capacity is full
                  </Label>
                </div>

                <Button onClick={handleSaveCapacity} disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Settings
                </Button>
              </CardContent>
            </Card>

            {/* Danger zone */}
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
                <CardDescription>
                  Permanently delete this event. This cannot be undone. All tickets, orders,
                  and registrations will be archived.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                  <AlertTriangle className="mr-2 h-4 w-4" /> Delete Event
                </Button>
              </CardContent>
            </Card>
          </>
        )}

        {/* Status change confirm */}
        {confirmAction && event && (
          <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{confirmAction.label}</DialogTitle>
                <DialogDescription>
                  Type the event title to confirm this action.
                </DialogDescription>
              </DialogHeader>
              <Input
                value={confirmTitle}
                onChange={(e) => setConfirmTitle(e.target.value)}
                placeholder={event.title}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirmAction(null)}>Cancel</Button>
                <Button
                  variant={confirmAction.next === "cancelled" ? "destructive" : "default"}
                  disabled={confirmTitle !== event.title || saving}
                  onClick={() => handleStatusChange(confirmAction.next)}
                >
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirm
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* Delete confirm */}
        {event && (
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete Event</DialogTitle>
                <DialogDescription>
                  Type <strong>{event.title}</strong> to confirm deletion.
                </DialogDescription>
              </DialogHeader>
              <Input
                value={deleteInput}
                onChange={(e) => setDeleteInput(e.target.value)}
                placeholder={event.title}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
                <Button
                  variant="destructive"
                  disabled={deleteInput !== event.title || deleting}
                  onClick={handleDelete}
                >
                  {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Delete Permanently
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
  );
}
