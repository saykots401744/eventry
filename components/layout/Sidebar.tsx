"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import {
  LayoutDashboard,
  Calendar,
  Ticket,
  Users,
  BarChart3,
  Settings,
  Building2,
  QrCode,
  Megaphone,
  BookOpen,
  Mic2,
  UsersRound,
  ArrowLeft,
  CreditCard,
} from "lucide-react";

const mainNav = [
  { href: "/organizer/dashboard",            label: "Dashboard",    icon: LayoutDashboard },
  { href: "/organizer/events",               label: "Events",       icon: Calendar        },
  { href: "/organizer/organization/settings",label: "Organization", icon: Building2       },
  { href: "/organizer/organization/team",    label: "Team",         icon: UsersRound      },
  { href: "/organizer/organization/billing", label: "Billing",      icon: CreditCard      },
];

const eventNav = (id: string) => [
  { href: `/organizer/events/${id}`,               label: "Overview",      icon: LayoutDashboard, exact: true },
  { href: `/organizer/events/${id}/tickets`,       label: "Tickets",       icon: Ticket           },
  { href: `/organizer/events/${id}/registrations`, label: "Registrations", icon: Users            },
  { href: `/organizer/events/${id}/agenda`,        label: "Agenda",        icon: BookOpen         },
  { href: `/organizer/events/${id}/speakers`,      label: "Speakers",      icon: Mic2             },
  { href: `/organizer/events/${id}/check-in`,      label: "Check-In",      icon: QrCode           },
  { href: `/organizer/events/${id}/analytics`,     label: "Analytics",     icon: BarChart3        },
  { href: `/organizer/events/${id}/marketing`,     label: "Marketing",     icon: Megaphone        },
  { href: `/organizer/events/${id}/settings`,      label: "Settings",      icon: Settings         },
];

export function Sidebar({ eventId }: { eventId?: string }) {
  const pathname = usePathname();
  const isEvent = !!eventId;
  const items = isEvent ? eventNav(eventId) : mainNav;

  return (
    <aside
      className={cn(
        "shrink-0 flex flex-col border-r border-white/[0.06]",
        isEvent ? "w-48 bg-zinc-900" : "w-56 bg-zinc-950"
      )}
    >
      {/* Logo — main nav only */}
      {!isEvent && (
        <div className="h-14 flex items-center gap-3 px-5 border-b border-white/[0.06] shrink-0">
          <div className="h-7 w-7 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
            <Calendar className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white leading-tight truncate">Eventry</p>
            <p className="text-[10px] text-zinc-600 leading-tight uppercase tracking-widest">
              Organizer
            </p>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {isEvent ? (
          <>
            <Link
              href="/organizer/events"
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Events
            </Link>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600 px-3 pb-2">
              Event
            </p>
          </>
        ) : (
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600 px-3 pt-2 pb-2">
            Workspace
          </p>
        )}

        {items.map((item) => {
          const Icon = item.icon;
          const active =
            "exact" in item && item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all",
                active
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-white" : "text-zinc-500"
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer — main nav only */}
      {!isEvent && (
        <div className="p-3 border-t border-white/[0.06]">
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to site
          </Link>
        </div>
      )}
    </aside>
  );
}
