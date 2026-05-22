"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { KeyboardSensor } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Plus, GripVertical, Pencil, Trash2, Loader2, Clock } from "lucide-react";

interface Track {
  id: string;
  name: string;
  color: string | null;
}

interface Session {
  id: string;
  track_id: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  session_type: string;
  sort_order: number;
  location_override: string | null;
}

const SESSION_TYPES = ["talk", "workshop", "panel", "break", "keynote", "networking", "other"];

const sessionEmpty: Omit<Session, "id" | "sort_order"> = {
  track_id: null,
  title: "",
  description: null,
  starts_at: "",
  ends_at: "",
  session_type: "talk",
  location_override: null,
};

function SortableSession({
  session,
  tracks,
  onEdit,
  onDelete,
}: {
  session: Session;
  tracks: Track[];
  onEdit: (s: Session) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: session.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const track = tracks.find((t) => t.id === session.track_id);
  const start = session.starts_at ? new Date(session.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  const end = session.ends_at ? new Date(session.ends_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2">
      <button
        className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing p-1"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <Card className="flex-1">
        <CardContent className="flex items-center gap-4 p-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-medium truncate">{session.title}</p>
              <Badge variant="outline" className="text-xs shrink-0">
                {session.session_type}
              </Badge>
              {track && (
                <Badge variant="secondary" className="text-xs shrink-0">
                  {track.name}
                </Badge>
              )}
            </div>
            {(start || end) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <Clock className="h-3 w-3" />
                {start} – {end}
              </p>
            )}
            {session.description && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{session.description}</p>
            )}
          </div>
          <div className="flex gap-1 shrink-0">
            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit(session)}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-destructive hover:text-destructive"
              onClick={() => onDelete(session.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AgendaPage() {
  const params = useParams<{ eventId: string }>();
  const supabase = createClient();

  const [tracks, setTracks] = useState<Track[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [sessionForm, setSessionForm] = useState(sessionEmpty);
  const [newTrackName, setNewTrackName] = useState("");
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  async function load() {
    const [{ data: t }, { data: s }] = await Promise.all([
      supabase.from("tracks").select("*").eq("event_id", params.eventId).order("name"),
      supabase
        .from("sessions")
        .select("*")
        .eq("event_id", params.eventId)
        .order("sort_order")
        .order("starts_at"),
    ]);
    setTracks(t ?? []);
    setSessions(s ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sessions.findIndex((s) => s.id === active.id);
    const newIndex = sessions.findIndex((s) => s.id === over.id);
    const reordered = arrayMove(sessions, oldIndex, newIndex);
    setSessions(reordered);

    await Promise.all(
      reordered.map((s, i) =>
        supabase.from("sessions").update({ sort_order: i }).eq("id", s.id)
      )
    );
  }

  function openCreateSession() {
    setEditingSession(null);
    setSessionForm(sessionEmpty);
    setSessionOpen(true);
  }

  function openEditSession(s: Session) {
    setEditingSession(s);
    setSessionForm({ ...s });
    setSessionOpen(true);
  }

  async function handleSaveSession() {
    if (!sessionForm.title.trim()) return;
    setSaving(true);

    if (editingSession) {
      await supabase
        .from("sessions")
        .update({ ...sessionForm })
        .eq("id", editingSession.id);
    } else {
      await supabase.from("sessions").insert({
        ...sessionForm,
        event_id: params.eventId,
        sort_order: sessions.length,
      });
    }

    setSaving(false);
    setSessionOpen(false);
    load();
  }

  async function handleDeleteSession(id: string) {
    await supabase.from("sessions").delete().eq("id", id);
    load();
  }

  async function handleAddTrack() {
    if (!newTrackName.trim()) return;
    await supabase.from("tracks").insert({ name: newTrackName.trim(), event_id: params.eventId });
    setNewTrackName("");
    setTrackOpen(false);
    load();
  }

  function sf(key: keyof typeof sessionForm, label: string, type = "text", multi = false) {
    const value = (sessionForm[key] ?? "") as string;
    const onChange = (v: string) => setSessionForm((f) => ({ ...f, [key]: v || null }));
    return (
      <div className="space-y-1">
        <Label htmlFor={key}>{label}</Label>
        {multi ? (
          <Textarea id={key} value={value} onChange={(e) => onChange(e.target.value)} rows={3} />
        ) : (
          <Input id={key} type={type} value={value} onChange={(e) => onChange(e.target.value)} />
        )}
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-bold">Agenda</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setTrackOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Add Track
            </Button>
            <Button onClick={openCreateSession}>
              <Plus className="mr-2 h-4 w-4" /> Add Session
            </Button>
          </div>
        </div>

        {tracks.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {tracks.map((t) => (
              <Badge key={t.id} variant="secondary">{t.name}</Badge>
            ))}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground border-2 border-dashed rounded-lg">
            <p className="font-medium">No sessions yet</p>
            <p className="text-sm mt-1">Add sessions and drag to reorder them.</p>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={sessions.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {sessions.map((s) => (
                  <SortableSession
                    key={s.id}
                    session={s}
                    tracks={tracks}
                    onEdit={openEditSession}
                    onDelete={handleDeleteSession}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

        {/* Session dialog */}
        <Dialog open={sessionOpen} onOpenChange={setSessionOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingSession ? "Edit Session" : "Add Session"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1">
                <Label htmlFor="title">Session Title *</Label>
                <Input
                  id="title"
                  value={sessionForm.title}
                  onChange={(e) => setSessionForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              {sf("description", "Description", "text", true)}

              <div className="grid grid-cols-2 gap-3">
                {sf("starts_at", "Start Time", "datetime-local")}
                {sf("ends_at", "End Time", "datetime-local")}
              </div>

              <div className="space-y-1">
                <Label htmlFor="session_type">Type</Label>
                <select
                  id="session_type"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={sessionForm.session_type}
                  onChange={(e) => setSessionForm((f) => ({ ...f, session_type: e.target.value }))}
                >
                  {SESSION_TYPES.map((t) => (
                    <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                  ))}
                </select>
              </div>

              {tracks.length > 0 && (
                <div className="space-y-1">
                  <Label htmlFor="track_id">Track</Label>
                  <select
                    id="track_id"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={sessionForm.track_id ?? ""}
                    onChange={(e) =>
                      setSessionForm((f) => ({ ...f, track_id: e.target.value || null }))
                    }
                  >
                    <option value="">No track</option>
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {sf("location_override", "Location Override (optional)")}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSessionOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveSession} disabled={saving || !sessionForm.title.trim()}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingSession ? "Save Changes" : "Add Session"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Track dialog */}
        <Dialog open={trackOpen} onOpenChange={setTrackOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Add Track</DialogTitle>
            </DialogHeader>
            <div className="space-y-2 py-2">
              <Label htmlFor="track_name">Track Name</Label>
              <Input
                id="track_name"
                value={newTrackName}
                onChange={(e) => setNewTrackName(e.target.value)}
                placeholder="Main Stage"
                onKeyDown={(e) => e.key === "Enter" && handleAddTrack()}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTrackOpen(false)}>Cancel</Button>
              <Button onClick={handleAddTrack} disabled={!newTrackName.trim()}>Add Track</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
