"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { generateSlug } from "@/lib/utils/slug";
import { ImageUpload } from "@/components/ui/ImageUpload";

export default function OrganizationSettingsPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [existing, setExisting] = useState<any>(null);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;

      const { data: membership } = await supabase
        .from("organization_members")
        .select("*, organizations(*)")
        .eq("user_id", user.id)
        .in("role", ["owner", "admin"])
        .limit(1)
        .single();

      if (membership?.organizations) {
        const org = membership.organizations;
        setExisting(org);
        setName(org.name || "");
        setSlug(org.slug || "");
        setDescription(org.description || "");
        setEmail(org.email || "");
        setWebsite(org.website_url || "");
        setLogoUrl(org.logo_url || null);
      }
      setFetching(false);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();

    if (existing) {
      const { error } = await supabase
        .from("organizations")
        .update({
          name,
          slug,
          description: description || null,
          email: email || null,
          website_url: website || null,
          logo_url: logoUrl,
        })
        .eq("id", existing.id);

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
    } else {
      const { error } = await supabase.rpc("create_organization", {
        p_name: name,
        p_slug: slug || generateSlug(name),
        p_description: description || null,
      });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      // Update email/website separately
      const { data: newOrg } = await supabase
        .from("organizations")
        .select("id")
        .eq("slug", slug || generateSlug(name))
        .single();

      if (newOrg) {
        await supabase
          .from("organizations")
          .update({ email: email || null, website_url: website || null })
          .eq("id", newOrg.id);
      }
    }

    router.push("/organizer/dashboard");
    router.refresh();
  }

  if (fetching) {
    return (
      <div className="p-8 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">
        {existing ? "Organization Settings" : "Create Your Organization"}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-3">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Organization Details</CardTitle>
            <CardDescription>
              This information is shown on your public event pages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Organization Logo</Label>
              <ImageUpload
                bucket="org-logos"
                value={logoUrl}
                onChange={setLogoUrl}
                aspectRatio="square"
                placeholder="Upload your organization logo"
                className="max-w-[200px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Organization Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!existing) setSlug(generateSlug(e.target.value));
                }}
                placeholder="Acme Events Inc."
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="slug">URL Slug *</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground whitespace-nowrap">
                  eventry.com/org/
                </span>
                <Input
                  id="slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                  placeholder="acme-events"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell people about your organization..."
                rows={3}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Contact Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="events@acme.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://acme.com"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {existing ? "Save Changes" : "Create Organization"}
          </Button>
        </div>
      </form>
    </div>
  );
}
