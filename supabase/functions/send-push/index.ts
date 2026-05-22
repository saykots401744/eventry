import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Web Push via VAPID — called internally after announcements, ticket confirmations, etc.
// Body: { user_id?: string, event_id?: string, title: string, body: string, url?: string }

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: object
): Promise<boolean> {
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY")!;
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY")!;
  const subject = `mailto:${Deno.env.get("VAPID_SUBJECT") ?? "admin@eventry.app"}`;

  // Build JWT for VAPID
  const origin = new URL(subscription.endpoint).origin;
  const now = Math.floor(Date.now() / 1000);
  const claims = { aud: origin, exp: now + 12 * 3600, sub: subject };
  const header = { alg: "ES256", typ: "JWT" };

  function b64url(data: Uint8Array | string): string {
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    let str = "";
    bytes.forEach((b) => (str += String.fromCharCode(b)));
    return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }

  const headerB64 = b64url(JSON.stringify(header));
  const claimsB64 = b64url(JSON.stringify(claims));
  const unsigned = `${headerB64}.${claimsB64}`;

  const keyData = Uint8Array.from(atob(vapidPrivate.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0)
  );
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(unsigned)
  );
  const jwt = `${unsigned}.${b64url(new Uint8Array(sig))}`;

  const body = JSON.stringify({ ...payload, timestamp: Date.now() });
  const res = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapidPublic}`,
      "Content-Type": "application/json",
      TTL: "86400",
    },
    body,
  });

  return res.ok || res.status === 201;
}

Deno.serve(async (req) => {
  const { user_id, event_id, title, body, url } = await req.json();

  let query = supabase.from("push_subscriptions").select("endpoint, p256dh, auth, user_id");

  if (user_id) {
    query = query.eq("user_id", user_id);
  } else if (event_id) {
    // Fan out to all ticket holders for this event
    const { data: ticketUsers } = await supabase
      .from("tickets")
      .select("user_id")
      .eq("event_id", event_id)
      .in("status", ["active", "checked_in"]);

    const userIds = [...new Set((ticketUsers ?? []).map((t) => t.user_id))];
    if (userIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }));
    }
    query = query.in("user_id", userIds);
  }

  const { data: subscriptions } = await query;
  if (!subscriptions || subscriptions.length === 0) {
    return new Response(JSON.stringify({ sent: 0 }));
  }

  let sent = 0;
  const stale: string[] = [];

  for (const sub of subscriptions) {
    const ok = await sendWebPush(
      { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      { title, body, url }
    );
    if (ok) {
      sent++;
    } else {
      stale.push(sub.endpoint);
    }
  }

  // Clean up expired subscriptions (410 Gone)
  if (stale.length > 0) {
    await supabase.from("push_subscriptions").delete().in("endpoint", stale);
  }

  console.log(`Sent ${sent}/${subscriptions.length} push notifications`);
  return new Response(JSON.stringify({ sent }), {
    headers: { "Content-Type": "application/json" },
  });
});
