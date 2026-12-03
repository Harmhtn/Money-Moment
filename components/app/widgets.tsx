"use client";

import { formatEuro } from "@/lib/money";
import type { Category } from "@/lib/types";
import {
  Baby,
  Banknote,
  Building2,
  Car,
  Church,
  Coins,
  Cross,
  Dumbbell,
  Ellipsis,
  Flower2,
  Gift,
  GraduationCap,
  Hammer,
  HandHeart,
  HeartPulse,
  House,
  Landmark,
  Palmtree,
  Pill,
  Repeat,
  School,
  Shield,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

const ICONS: Record<string, LucideIcon> = {
  Baby,
  Banknote,
  Building2,
  Car,
  Church,
  Coins,
  Cross,
  Dumbbell,
  Ellipsis,
  Flower2,
  Gift,
  GraduationCap,
  Hammer,
  HandHeart,
  HeartPulse,
  House,
  Landmark,
  Palmtree,
  Pill,
  Repeat,
  School,
  Shield,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  Wallet,
  Zap,
};

export function CategoryIcon({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  const Icon = ICONS[name] ?? Ellipsis;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size, backgroundColor: `${color}26`, color }}
    >
      <Icon size={Math.round(size * 0.52)} strokeWidth={2} />
    </span>
  );
}

export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: Category[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [more, setMore] = useState(false);
  const active = categories
    .filter((category) => !category.archived && (category.kind === "variabel" || category.id === value))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const quick = active.filter((category) => category.quick);
  const rest = active.filter((category) => !category.quick);
  const selectedIsRest = rest.some((category) => category.id === value);
  const shown = more || selectedIsRest ? active : quick;
  return (
    <div className="w-full min-w-0">
      <div className="flex w-full min-w-0 flex-wrap gap-2" role="group" aria-label="Categorie">
        {shown.map((category) => {
          const selected = value === category.id;
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={selected}
              data-testid={`category-${category.slug}`}
              onClick={() => onChange(category.id)}
              className={`flex max-w-full min-h-11 items-center gap-2 rounded-full px-3 py-2 text-left text-sm ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}
            >
              <CategoryIcon name={category.icon} color={selected ? "#fff" : category.color} size={22} />
              <span className="min-w-0 break-words">{category.name}</span>
            </button>
          );
        })}
      </div>
      {!more && !selectedIsRest && rest.length > 0 ? (
        <button type="button" className="mt-2 text-sm font-medium text-primary" onClick={() => setMore(true)}>
          Alle categorieën
        </button>
      ) : null}
    </div>
  );
}

export function Meter({ spent, budget, label }: { spent: number; budget: number; label: string }) {
  const ratio = budget <= 0 ? 0 : Math.min(Math.max(spent, 0) / budget, 1);
  const over = spent > budget;
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
        <span>{label}</span>
        <span className={`max-w-full text-right break-words tabular-nums ${over ? "font-medium text-[#FF3B30]" : "text-muted-foreground"}`}>
          {formatEuro(spent)} van {formatEuro(budget)}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
        <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: over ? "#FF3B30" : "#34C759" }} />
      </div>
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 max-w-full rounded-2xl bg-card ${className}`}>{children}</section>;
}

export function Spinner({ label = "Laden…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <div className="size-8 animate-spin rounded-full border-2 border-black/10 border-t-primary dark:border-white/15" />
      <p>{label}</p>
    </div>
  );
}

export function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-[13px] text-muted-foreground">
      {children}
    </label>
  );
}
