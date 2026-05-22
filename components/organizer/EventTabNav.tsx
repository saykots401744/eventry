"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

const tabs = (id: string) => [
  { href: `/organizer/events/${id}`,               label: "Overview",      exact: true },
  { href: `/organizer/events/${id}/tickets`,       label: "Tickets"               },
  { href: `/organizer/events/${id}/registrations`, label: "Registrations"         },
  { href: `/organizer/events/${id}/agenda`,        label: "Agenda"                },
  { href: `/organizer/events/${id}/speakers`,      label: "Speakers"              },
  { href: `/organizer/events/${id}/check-in`,      label: "Check-In"              },
  { href: `/organizer/events/${id}/analytics`,     label: "Analytics"             },
  { href: `/organizer/events/${id}/marketing`,     label: "Marketing"             },
  { href: `/organizer/events/${id}/settings`,      label: "Settings"              },
];

export function EventTabNav({ eventId }: { eventId: string }) {
  const pathname = usePathname();

  return (
    <nav className="flex overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] -mb-px">
      {tabs(eventId).map(({ href, label, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "shrink-0 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              active
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-zinc-300"
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
