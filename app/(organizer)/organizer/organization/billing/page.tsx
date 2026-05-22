import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, CheckCircle2, AlertCircle } from "lucide-react";

export default async function BillingPage() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("*, organizations(*)")
    .eq("user_id", user.id)
    .in("role", ["owner", "admin"])
    .limit(1)
    .single();

  if (!membership) redirect("/organizer/organization/settings");

  const org = membership.organizations as any;

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Billing &amp; Payouts</h1>

      <Card>
        <CardHeader>
          <CardTitle>PayPal Commerce Platform</CardTitle>
          <CardDescription>
            Connect your PayPal account to receive payouts from ticket sales.
            Eventry charges a {org?.platform_fee_percent ?? 5}% platform fee.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {org?.paypal_merchant_id ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {org.paypal_charges_enabled ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                    <span className="font-medium">PayPal account connected</span>
                    <Badge variant="default">Active</Badge>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-5 w-5 text-yellow-500" />
                    <span className="font-medium">Account setup incomplete</span>
                    <Badge variant="secondary">Restricted</Badge>
                  </>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Merchant ID: <code className="text-xs">{org.paypal_merchant_id}</code>
              </p>
              <Button variant="outline" size="sm" asChild>
                <a href="https://www.paypal.com/businessmanage/account/aboutBusiness" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" /> Open PayPal Dashboard
                </a>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Connect your PayPal account to accept payments and receive payouts directly.
              </p>
              <Button asChild>
                <a href={`/api/paypal/connect/onboard?org_id=${org?.id}`}>
                  Connect PayPal Account
                </a>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fee Structure</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Platform fee</span>
            <span className="font-medium">{org?.platform_fee_percent ?? 5}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">PayPal processing fee</span>
            <span className="font-medium">3.49% + fixed fee per transaction</span>
          </div>
          <div className="flex justify-between border-t pt-2">
            <span className="text-muted-foreground">Free events</span>
            <span className="font-medium text-green-600">No fees</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
