"use client";

import { useHousehold } from "@/components/app/provider";
import { APP_VERSION } from "@/lib/version";
import { Calendar, Ellipsis, House, PiggyBank, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Start", icon: House },
  { href: "/maand", label: "Maand", icon: Calendar },
  { href: "/budget", label: "Budget", icon: SlidersHorizontal },
  { href: "/spaarpot", label: "Spaarpot", icon: PiggyBank },
  { href: "/instellingen", label: "Meer", icon: Ellipsis },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/maand") return pathname === "/maand" || pathname.startsWith("/afsluiten");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { error, clearError } = useHousehold();
  return (
    <div className="mx-auto min-h-dvh w-full min-w-0 max-w-lg">
      <div className="w-full min-w-0 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(6.75rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
        {error ? (
          <button
            type="button"
            onClick={clearError}
            className="mb-3 w-full rounded-xl bg-[#FF3B30]/10 px-3 py-2 text-left text-sm text-[#FF3B30]"
          >
            {error}
          </button>
        ) : null}
        {children}
      </div>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/90 backdrop-blur-xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Hoofdmenu"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map((tab) => {
            const active = isActive(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] ${active ? "text-primary" : "text-muted-foreground"}`}
                >
                  <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="pb-1 text-center text-[11px] text-muted-foreground">versie {APP_VERSION}</p>
      </nav>
    </div>
  );
}
