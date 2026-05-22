"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  Building2,
  Users,
  ClipboardList,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const nav = [
  { href: "/admin/dashboard",      label: "Overview",       icon: LayoutDashboard },
  { href: "/admin/applications",   label: "Applications",   icon: ClipboardList   },
  { href: "/admin/events",         label: "Events",         icon: Calendar        },
  { href: "/admin/organizations",  label: "Organizations",  icon: Building2       },
  { href: "/admin/users",          label: "Users",          icon: Users           },
];

export function AdminSideNav() {
  const pathname = usePathname();

  return (
    <aside className="w-56 bg-zinc-950 flex flex-col shrink-0 hidden md:flex border-r border-white/[0.06]">
      {/* Logo */}
      <div className="h-14 flex items-center gap-3 px-5 border-b border-white/[0.06]">
        <div className="h-7 w-7 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-white leading-tight truncate">Eventry</p>
          <p className="text-[10px] text-zinc-600 leading-tight uppercase tracking-widest">
            Admin
          </p>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600 px-3 pt-2 pb-2">
          Management
        </p>
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all",
                active
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-colors",
                  active ? "text-white" : "text-zinc-500"
                )}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-white/[0.06]">
        <Link
          href="/"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to site
        </Link>
      </div>
    </aside>
  );
}
