"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { eventSchema, type EventFormValues } from "@/lib/validations/event";
import { generateSlug } from "@/lib/utils/slug";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import type { Event } from "@/lib/supabase/types";
import { ImageUpload } from "@/components/ui/ImageUpload";

interface EventFormProps {
  organizationId: string;
  event?: Event;
}

export function EventForm({ organizationId, event }: EventFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(event?.cover_image_url ?? null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: event
      ? {
          title: event.title,
          short_description: event.short_description || "",
          description: event.description || "",
          venue_name: event.venue_name || "",
          venue_address: event.venue_address || "",
          venue_city: event.venue_city || "",
          venue_state: event.venue_state || "",
          venue_country: event.venue_country || "US",
          is_virtual: event.is_virtual,
          virtual_url: event.virtual_url || "",
          starts_at: event.starts_at ? event.starts_at.slice(0, 16) : "",
          ends_at: event.ends_at ? event.ends_at.slice(0, 16) : "",
          timezone: event.timezone || "UTC",
          status: event.status === "published" ? "published" : "draft",
          visibility: event.visibility || "public",
          capacity: event.capacity || undefined,
          waitlist_enabled: event.waitlist_enabled,
          refund_policy: event.refund_policy || "",
          tags: event.tags || [],
          seo_title: event.seo_title || "",
          seo_description: event.seo_description || "",
        }
      : {
          venue_country: "US",
          is_virtual: false,
          status: "draft",
          visibility: "public",
          waitlist_enabled: true,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        },
  });

  const isVirtual = watch("is_virtual");

  async function onSubmit(values: EventFormValues) {
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const slug = event?.slug || generateSlug(values.title) + "-" + Date.now().toString(36);

    const payload = {
      ...values,
      slug,
      cover_image_url: coverImageUrl,
      organization_id: organizationId,
      created_by: user.id,
      virtual_url: values.virtual_url || null,
      venue_name: values.venue_name || null,
      venue_address: values.venue_address || null,
      venue_city: values.venue_city || null,
      venue_state: values.venue_state || null,
      short_description: values.short_description || null,
      description: values.description || null,
      refund_policy: values.refund_policy || null,
      seo_title: values.seo_title || null,
      seo_description: values.seo_description || null,
      capacity: values.capacity || null,
      registration_opens_at: values.registration_opens_at || null,
      registration_closes_at: values.registration_closes_at || null,
      tags: values.tags?.length ? values.tags : null,
    };

    let savedEvent: Event | null = null;

    if (event) {
      const { data, error: updateError } = await supabase
        .from("events")
        .update(payload)
        .eq("id", event.id)
        .select()
        .single();

      if (updateError) {
        setError(updateError.message);
        setLoading(false);
        return;
      }
      savedEvent = data;
    } else {
      const { data, error: insertError } = await supabase
        .from("events")
        .insert(payload)
        .select()
        .single();

      if (insertError) {
        setError(insertError.message);
        setLoading(false);
        return;
      }
      savedEvent = data;
    }

    router.push(`/organizer/events/${savedEvent!.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && (
        <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-3">
          {error}
        </div>
      )}

      <Tabs defaultValue="basics">
        <TabsList className="mb-6">
          <TabsTrigger value="basics">Basics</TabsTrigger>
          <TabsTrigger value="location">Location</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="seo">SEO</TabsTrigger>
        </TabsList>

        {/* Basics */}
        <TabsContent value="basics" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Event Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Cover Image</Label>
                <ImageUpload
                  bucket="event-covers"
                  value={coverImageUrl}
                  onChange={setCoverImageUrl}
                  aspectRatio="video"
                  placeholder="Upload a cover image for your event"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Event Title *</Label>
                <Input id="title" {...register("title")} placeholder="Summer Tech Conference 2026" />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="short_description">Short Description</Label>
                <Input
                  id="short_description"
                  {...register("short_description")}
                  placeholder="A brief one-liner shown on event cards (max 300 chars)"
                  maxLength={300}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Full Description</Label>
                <Textarea
                  id="description"
                  {...register("description")}
                  placeholder="Tell attendees what to expect..."
                  rows={8}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="starts_at">Start Date & Time *</Label>
                  <Input
                    id="starts_at"
                    type="datetime-local"
                    {...register("starts_at")}
                  />
                  {errors.starts_at && (
                    <p className="text-xs text-destructive">{errors.starts_at.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ends_at">End Date & Time *</Label>
                  <Input
                    id="ends_at"
                    type="datetime-local"
                    {...register("ends_at")}
                  />
                  {errors.ends_at && (
                    <p className="text-xs text-destructive">{errors.ends_at.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <Input id="timezone" {...register("timezone")} placeholder="America/New_York" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Location */}
        <TabsContent value="location" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="is_virtual"
                  {...register("is_virtual")}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="is_virtual">This is a virtual / online event</Label>
              </div>

              {isVirtual ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="virtual_url">Meeting URL</Label>
                    <Input
                      id="virtual_url"
                      type="url"
                      {...register("virtual_url")}
                      placeholder="https://zoom.us/j/..."
                    />
                    {errors.virtual_url && (
                      <p className="text-xs text-destructive">{errors.virtual_url.message}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Only visible to registered attendees.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Platform</Label>
                    <Select
                      onValueChange={(v) =>
                        setValue("virtual_platform", v as "zoom" | "meet" | "teams" | "custom")
                      }
                      defaultValue={event?.virtual_platform || undefined}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select platform" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="zoom">Zoom</SelectItem>
                        <SelectItem value="meet">Google Meet</SelectItem>
                        <SelectItem value="teams">Microsoft Teams</SelectItem>
                        <SelectItem value="custom">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="venue_name">Venue Name</Label>
                    <Input
                      id="venue_name"
                      {...register("venue_name")}
                      placeholder="Moscone Center"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="venue_address">Street Address</Label>
                    <Input
                      id="venue_address"
                      {...register("venue_address")}
                      placeholder="747 Howard St"
                    />
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="venue_city">City</Label>
                      <Input
                        id="venue_city"
                        {...register("venue_city")}
                        placeholder="San Francisco"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="venue_state">State</Label>
                      <Input id="venue_state" {...register("venue_state")} placeholder="CA" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="venue_country">Country</Label>
                      <Input
                        id="venue_country"
                        {...register("venue_country")}
                        placeholder="US"
                        maxLength={2}
                      />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings */}
        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Event Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    onValueChange={(v) => setValue("status", v as "draft" | "published")}
                    defaultValue={event?.status === "published" ? "published" : "draft"}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Visibility</Label>
                  <Select
                    onValueChange={(v) =>
                      setValue("visibility", v as "public" | "unlisted" | "private")
                    }
                    defaultValue={event?.visibility || "public"}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="public">Public</SelectItem>
                      <SelectItem value="unlisted">Unlisted (link only)</SelectItem>
                      <SelectItem value="private">Private</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="capacity">Capacity (leave blank for unlimited)</Label>
                <Input
                  id="capacity"
                  type="number"
                  {...register("capacity", { valueAsNumber: true })}
                  placeholder="500"
                  min={1}
                />
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="waitlist_enabled"
                  {...register("waitlist_enabled")}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="waitlist_enabled">Enable waitlist when sold out</Label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="registration_opens_at">Registration Opens</Label>
                  <Input
                    id="registration_opens_at"
                    type="datetime-local"
                    {...register("registration_opens_at")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="registration_closes_at">Registration Closes</Label>
                  <Input
                    id="registration_closes_at"
                    type="datetime-local"
                    {...register("registration_closes_at")}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="refund_policy">Refund Policy</Label>
                <Textarea
                  id="refund_policy"
                  {...register("refund_policy")}
                  placeholder="Describe your refund policy..."
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SEO */}
        <TabsContent value="seo" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>SEO & Sharing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="seo_title">SEO Title (max 70 chars)</Label>
                <Input
                  id="seo_title"
                  {...register("seo_title")}
                  placeholder="Defaults to event title"
                  maxLength={70}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="seo_description">Meta Description (max 160 chars)</Label>
                <Textarea
                  id="seo_description"
                  {...register("seo_description")}
                  placeholder="Brief description for search engines and social sharing"
                  maxLength={160}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex gap-3 justify-end">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {event ? "Save Changes" : "Create Event"}
        </Button>
      </div>
    </form>
  );
}
