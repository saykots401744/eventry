"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Megaphone, Users, Loader2, Copy, Check } from "lucide-react";
import { formatEventDateRange } from "@/lib/utils/date";

interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  is_pinned: boolean;
  created_at: string;
}

interface WaitlistEntry {
  id: string;
  email: string;
  full_name: string | null;
  position: number;
  created_at: string;
  status: string;
}

interface EventInfo {
  id: string;
  title: string;
  slug: string;
  starts_at: string;
  ends_at: string;
}

export default function MarketingPage() {
  const params = useParams<{ eventId: string }>();
  const supabase = createClient();

  const [event, setEvent] = useState<EventInfo | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", audience: "all", is_pinned: false });
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  async function load() {
    const [{ data: e }, { data: a }, { data: w }] = await Promise.all([
      supabase
        .from("events")
        .select("id, title, slug, starts_at, ends_at")
        .eq("id", params.eventId)
        .single(),
      supabase
        .from("announcements")
        .select("*")
        .eq("event_id", params.eventId)
        .order("created_at", { ascending: false }),
      supabase
        .from("waitlist")
        .select("id, email, full_name, position, created_at, status")
        .eq("event_id", params.eventId)
        .order("position"),
    ]);
    setEvent(e ?? null);
    setAnnouncements(a ?? []);
    setWaitlist(w ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave() {
    if (!form.title.trim() || !form.body.trim()) return;
    setSaving(true);
    await supabase.from("announcements").insert({ ...form, event_id: params.eventId });
    setSaving(false);
    setOpen(false);
    setForm({ title: "", body: "", audience: "all", is_pinned: false });
    load();
  }

  async function handleDelete(id: string) {
    await supabase.from("announcements").delete().eq("id", id);
    load();
  }

  function copyEventUrl() {
    if (!event) return;
    const url = `${window.location.origin}/events/${event.slug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const appUrl = typeof window !== "undefined" ? window.location.origin : "";
  const eventUrl = event ? `${appUrl}/events/${event.slug}` : "";

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <h1 className="text-2xl font-bold">Marketing</h1>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs defaultValue="announcements">
            <TabsList>
              <TabsTrigger value="announcements">Announcements</TabsTrigger>
              <TabsTrigger value="share">Share & Promote</TabsTrigger>
              <TabsTrigger value="waitlist">Waitlist ({waitlist.length})</TabsTrigger>
            </TabsList>

            {/* Announcements */}
            <TabsContent value="announcements" className="space-y-4 mt-4">
              <div className="flex justify-end">
                <Button onClick={() => setOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" /> New Announcement
                </Button>
              </div>

              {announcements.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                  <Megaphone className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p>No announcements yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {announcements.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium">{a.title}</p>
                              {a.is_pinned && <Badge variant="secondary">Pinned</Badge>}
                              <Badge variant="outline" className="text-xs">{a.audience}</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">{a.body}</p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(a.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive shrink-0"
                            onClick={() => handleDelete(a.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Share & Promote */}
            <TabsContent value="share" className="space-y-4 mt-4">
              {event && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Event URL</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex gap-2">
                        <Input value={eventUrl} readOnly className="font-mono text-sm" />
                        <Button variant="outline" onClick={copyEventUrl} className="shrink-0">
                          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Social Share Copy</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {[
                        {
                          label: "Twitter / X",
                          text: `🎉 Join me at ${event.title}!\n${formatEventDateRange(event.starts_at, event.ends_at)}\n\nGet your ticket: ${eventUrl}`,
                        },
                        {
                          label: "LinkedIn",
                          text: `I'm excited to share ${event.title}!\n\n${formatEventDateRange(event.starts_at, event.ends_at)}\n\nRegister here: ${eventUrl}`,
                        },
                      ].map((s) => (
                        <div key={s.label} className="space-y-1">
                          <Label>{s.label}</Label>
                          <Textarea value={s.text} readOnly rows={3} className="text-sm" />
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Embed Button</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Textarea
                        readOnly
                        rows={3}
                        className="font-mono text-xs"
                        value={`<a href="${eventUrl}" target="_blank" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-family:sans-serif;">Register Now</a>`}
                      />
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            {/* Waitlist */}
            <TabsContent value="waitlist" className="space-y-4 mt-4">
              {waitlist.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p>No waitlist entries yet.</p>
                </div>
              ) : (
                <Card>
                  <CardContent className="p-0">
                    <table className="w-full text-sm">
                      <thead className="border-b">
                        <tr>
                          <th className="text-left p-3 font-medium text-muted-foreground">#</th>
                          <th className="text-left p-3 font-medium text-muted-foreground">Name</th>
                          <th className="text-left p-3 font-medium text-muted-foreground">Email</th>
                          <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                          <th className="text-left p-3 font-medium text-muted-foreground">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {waitlist.map((w) => (
                          <tr key={w.id}>
                            <td className="p-3 text-muted-foreground">{w.position}</td>
                            <td className="p-3">{w.full_name ?? "—"}</td>
                            <td className="p-3">{w.email}</td>
                            <td className="p-3">
                              <Badge variant={w.status === "waiting" ? "outline" : "secondary"}>
                                {w.status}
                              </Badge>
                            </td>
                            <td className="p-3 text-muted-foreground">
                              {new Date(w.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>New Announcement</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1">
                <Label htmlFor="ann-title">Title *</Label>
                <Input
                  id="ann-title"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ann-body">Message *</Label>
                <Textarea
                  id="ann-body"
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  rows={4}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ann-audience">Audience</Label>
                <select
                  id="ann-audience"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={form.audience}
                  onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value }))}
                >
                  <option value="all">All Attendees</option>
                  <option value="registered">Registered Only</option>
                  <option value="checked_in">Checked-In Only</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ann-pinned"
                  checked={form.is_pinned}
                  onChange={(e) => setForm((f) => ({ ...f, is_pinned: e.target.checked }))}
                  className="h-4 w-4 accent-primary"
                />
                <Label htmlFor="ann-pinned" className="cursor-pointer">Pin this announcement</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                onClick={handleSave}
                disabled={saving || !form.title.trim() || !form.body.trim()}
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Post Announcement
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
