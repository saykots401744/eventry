import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";
import { getAuthUser } from "@/lib/supabase/session";
import { createClient } from "@/lib/supabase/server";
import { UserMenu } from "@/components/layout/UserMenu";

// Async component — reads cookies and fetches profile.
// Wrapped in Suspense so the static page shell renders immediately.
async function HeaderAuth() {
  const user = await getAuthUser();

  if (!user) {
    return (
      <>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/auth/login">Sign In</Link>
        </Button>
        <Button size="sm" asChild>
          <Link href="/auth/register">Get Started</Link>
        </Button>
      </>
    );
  }

  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return <UserMenu email={user.email ?? ""} role={data?.role ?? null} />;
}

// Placeholder while HeaderAuth resolves — same width as the buttons so there's no layout shift
function HeaderAuthSkeleton() {
  return (
    <div className="flex items-center gap-3" aria-hidden>
      <div className="h-8 w-16 rounded-md bg-muted animate-pulse" />
      <div className="h-8 w-24 rounded-md bg-muted animate-pulse" />
    </div>
  );
}

// Header shell is purely static — no async work here, no cookies read.
// Auth section streams in via Suspense.
export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-black text-lg tracking-tight"
        >
          <Calendar className="h-5 w-5 text-primary" />
          Eventry
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium ml-4">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            Home
          </Link>
          <Link
            href="/events"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            Browse Events
          </Link>
        </nav>

        <div className="flex items-center gap-3 ml-auto">
          <Suspense fallback={<HeaderAuthSkeleton />}>
            <HeaderAuth />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
