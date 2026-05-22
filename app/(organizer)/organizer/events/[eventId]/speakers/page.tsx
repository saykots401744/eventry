"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, User, Loader2, Globe, Twitter, Linkedin } from "lucide-react";
import { ImageUpload } from "@/components/ui/ImageUpload";

interface Speaker {
  id: string;
  full_name: string;
  title: string | null;
  company: string | null;
  bio: string | null;
  avatar_url: string | null;
  website_url: string | null;
  twitter_handle: string | null;
  linkedin_url: string | null;
}

const empty: Omit<Speaker, "id"> = {
  full_name: "",
  title: null,
  company: null,
  bio: null,
  avatar_url: null,
  website_url: null,
  twitter_handle: null,
  linkedin_url: null,
};

export default function SpeakersPage() {
  const params = useParams<{ eventId: string }>();
  const supabase = createClient();

  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Speaker | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase
      .from("speakers")
      .select("*")
      .eq("event_id", params.eventId)
      .order("full_name");
    setSpeakers(data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function openCreate() {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  }

  function openEdit(s: Speaker) {
    setEditing(s);
    setForm({ ...s });
    setOpen(true);
  }

  async function handleSave() {
    if (!form.full_name.trim()) return;
    setSaving(true);

    if (editing) {
      await supabase.from("speakers").update({ ...form }).eq("id", editing.id);
    } else {
      await supabase.from("speakers").insert({ ...form, event_id: params.eventId });
    }

    setSaving(false);
    setOpen(false);
    load();
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    await supabase.from("speakers").delete().eq("id", id);
    setDeletingId(null);
    load();
  }

  function field(key: keyof typeof form, label: string, type = "text", multi = false) {
    const value = (form[key] ?? "") as string;
    const change = (v: string) => setForm((f) => ({ ...f, [key]: v || null }));
    return (
      <div className="space-y-1">
        <Label htmlFor={key}>{label}</Label>
        {multi ? (
          <Textarea
            id={key}
            value={value}
            onChange={(e) => change(e.target.value)}
            rows={3}
          />
        ) : (
          <Input id={key} type={type} value={value} onChange={(e) => change(e.target.value)} />
        )}
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Speakers</h1>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Speaker
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : speakers.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <User className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p>No speakers yet. Add your first speaker.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {speakers.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {s.avatar_url ? (
                        <img
                          src={s.avatar_url}
                          alt={s.full_name}
                          className="h-10 w-10 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium truncate">{s.full_name}</p>
                        {(s.title || s.company) && (
                          <p className="text-xs text-muted-foreground truncate">
                            {[s.title, s.company].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(s)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        disabled={deletingId === s.id}
                        onClick={() => handleDelete(s.id)}
                      >
                        {deletingId === s.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {s.bio && (
                    <p className="text-sm text-muted-foreground line-clamp-2">{s.bio}</p>
                  )}

                  <div className="flex gap-3">
                    {s.website_url && (
                      <a href={s.website_url} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                        <Globe className="h-4 w-4" />
                      </a>
                    )}
                    {s.twitter_handle && (
                      <a href={`https://twitter.com/${s.twitter_handle}`} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                        <Twitter className="h-4 w-4" />
                      </a>
                    )}
                    {s.linkedin_url && (
                      <a href={s.linkedin_url} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                        <Linkedin className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Speaker" : "Add Speaker"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  required
                />
              </div>
              {field("title", "Title / Role")}
              {field("company", "Company / Organization")}
              {field("bio", "Bio", "text", true)}
              <div className="space-y-1">
                <Label>Avatar Photo</Label>
                <ImageUpload
                  bucket="avatars"
                  value={form.avatar_url}
                  onChange={(url) => setForm((f) => ({ ...f, avatar_url: url }))}
                  aspectRatio="square"
                  placeholder="Upload speaker photo"
                  className="max-w-[180px]"
                />
              </div>
              {field("website_url", "Website URL", "url")}
              {field("twitter_handle", "Twitter Handle")}
              {field("linkedin_url", "LinkedIn URL", "url")}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving || !form.full_name.trim()}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editing ? "Save Changes" : "Add Speaker"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
