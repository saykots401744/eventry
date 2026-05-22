import Link from "next/link";
import { Calendar } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#0b0d17] text-white/60">
      <div className="container py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          {/* Col 1: Brand */}
          <div className="space-y-3">
            <Link
              href="/"
              className="flex items-center gap-2 font-black text-lg text-white tracking-tight"
            >
              <Calendar className="h-5 w-5 text-primary" />
              Eventry
            </Link>
            <p className="text-sm text-white/40">The modern event platform.</p>
          </div>

          {/* Col 2: Platform */}
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/30">
              Platform
            </p>
            <nav className="flex flex-col gap-2.5 text-sm">
              <Link
                href="/events"
                className="text-white/50 hover:text-white transition-colors"
              >
                Browse Events
              </Link>
              <Link
                href="/organizer/events/new"
                className="text-white/50 hover:text-white transition-colors"
              >
                Create Event
              </Link>
              <Link
                href="/auth/login"
                className="text-white/50 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="text-white/50 hover:text-white transition-colors"
              >
                Register
              </Link>
            </nav>
          </div>

          {/* Col 3: Categories */}
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/30">
              Categories
            </p>
            <nav className="flex flex-col gap-2.5 text-sm">
              {[
                { label: "Concerts",   q: "Concerts"   },
                { label: "Tech & Dev", q: "Tech & Dev" },
                { label: "Workshops",  q: "Workshops"  },
                { label: "Festivals",  q: "Festivals"  },
              ].map((cat) => (
                <Link
                  key={cat.q}
                  href={`/events?q=${encodeURIComponent(cat.q)}`}
                  className="text-white/50 hover:text-white transition-colors"
                >
                  {cat.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
          <p className="text-white/30">
            &copy; {new Date().getFullYear()} Eventry. All rights reserved.
          </p>
          <p className="text-white/30">Built for event lovers.</p>
        </div>
      </div>
    </footer>
  );
}
