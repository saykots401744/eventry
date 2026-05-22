"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils/currency";
import { Plus, Edit, Trash2, Loader2 } from "lucide-react";

interface TicketTier {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  quantity_total: number | null;
  quantity_sold: number;
  is_visible: boolean;
  sort_order: number;
  perks: string[] | null;
}

export default function TicketTiersPage() {
  const params = useParams<{ eventId: string }>();
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TicketTier | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "0",
    quantity_total: "",
    is_visible: true,
  });

  const supabase = createClient();

  async function fetchTiers() {
    const { data } = await supabase
      .from("ticket_tiers")
      .select("*")
      .eq("event_id", params.eventId)
      .order("sort_order");
    setTiers(data || []);
    setLoading(false);
  }

  useEffect(() => { fetchTiers(); }, [params.eventId]);

  function openCreate() {
    setEditing(null);
    setForm({ name: "", description: "", price: "0", quantity_total: "", is_visible: true });
    setDialogOpen(true);
  }

  function openEdit(tier: TicketTier) {
    setEditing(tier);
    setForm({
      name: tier.name,
      description: tier.description || "",
      price: String(tier.price / 100),
      quantity_total: tier.quantity_total ? String(tier.quantity_total) : "",
      is_visible: tier.is_visible,
    });
    setDialogOpen(true);
  }

  async function saveTier() {
    setSaving(true);
    const payload = {
      event_id: params.eventId,
      name: form.name,
      description: form.description || null,
      price: Math.round(parseFloat(form.price) * 100),
      quantity_total: form.quantity_total ? parseInt(form.quantity_total) : null,
      is_visible: form.is_visible,
      sort_order: editing ? editing.sort_order : tiers.length,
    };

    if (editing) {
      await supabase.from("ticket_tiers").update(payload).eq("id", editing.id);
    } else {
      await supabase.from("ticket_tiers").insert(payload);
    }

    await fetchTiers();
    setDialogOpen(false);
    setSaving(false);
  }

  async function deleteTier(id: string) {
    if (!confirm("Delete this ticket tier? This cannot be undone if tickets have been sold.")) return;
    await supabase.from("ticket_tiers").delete().eq("id", id);
    await fetchTiers();
  }

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Ticket Tiers</h1>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Tier
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : tiers.length > 0 ? (
          <div className="space-y-3">
            {tiers.map((tier) => (
              <Card key={tier.id}>
                <CardContent className="flex items-center gap-4 p-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{tier.name}</span>
                      {!tier.is_visible && <Badge variant="outline">Hidden</Badge>}
                    </div>
                    {tier.description && (
                      <p className="text-sm text-muted-foreground mt-0.5">{tier.description}</p>
                    )}
                    <div className="flex gap-4 mt-2 text-sm">
                      <span className="font-semibold">
                        {tier.price === 0 ? "Free" : formatCurrency(tier.price)}
                      </span>
                      <span className="text-muted-foreground">
                        {tier.quantity_sold} sold
                        {tier.quantity_total ? ` / ${tier.quantity_total}` : " (unlimited)"}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={() => openEdit(tier)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => deleteTier(tier.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <p>No ticket tiers yet. Add your first ticket type.</p>
              <Button className="mt-4" onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" /> Add First Tier
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Ticket Tier" : "New Ticket Tier"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="General Admission"
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What's included with this ticket?"
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Price (USD)</Label>
                  <Input
                    type="number"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    min="0"
                    step="0.01"
                    placeholder="0.00 for free"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Quantity (blank = unlimited)</Label>
                  <Input
                    type="number"
                    value={form.quantity_total}
                    onChange={(e) => setForm({ ...form, quantity_total: e.target.value })}
                    min="1"
                    placeholder="∞"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_visible"
                  checked={form.is_visible}
                  onChange={(e) => setForm({ ...form, is_visible: e.target.checked })}
                  className="h-4 w-4"
                />
                <Label htmlFor="is_visible">Visible to attendees</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveTier} disabled={saving || !form.name}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editing ? "Save Changes" : "Create Tier"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
