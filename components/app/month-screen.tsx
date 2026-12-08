"use client";

import { ExpenseDialog } from "@/components/app/expense-dialog";
import { PageHint } from "@/components/app/page-hint";
import { useHousehold } from "@/components/app/provider";
import { Card, CategoryIcon, Meter } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";
import { addMonths, compareMonth, currentMonth, monthIndex, monthTitle, shortDate } from "@/lib/dates";
import { fixedTotals, summarizeMonth, variableTotals } from "@/lib/gamification";
import { formatEuro } from "@/lib/money";
import type { CategoryKind, Expense } from "@/lib/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type Filter = "alles" | CategoryKind;

export function MonthScreen() {
  const app = useHousehold();
  const snapshot = app.snapshot;
  const initial = currentMonth();
  const [cursor, setCursor] = useState(initial);
  const [filter, setFilter] = useState<Filter>("variabel");
  const [editing, setEditing] = useState<Expense | null>(null);

  useEffect(() => {
    app.ensureMonth(cursor.year, cursor.month);
  }, [app, cursor.year, cursor.month]);

  if (!snapshot) return null;
  const bundle = snapshot.months.find((item) => item.year === cursor.year && item.month === cursor.month);
  const summary = bundle
    ? summarizeMonth({
        categories: snapshot.categories,
        budgetRows: bundle.budgetRows,
        expenses: bundle.expenses,
        year: cursor.year,
        month: cursor.month,
      })
    : null;
  const variable = summary ? variableTotals(summary) : null;
  const fixed = summary ? fixedTotals(summary) : null;
  const close = snapshot.closes.find((item) => item.year === cursor.year && item.month === cursor.month);
  const now = currentMonth();
  const canClose = compareMonth(cursor, now) <= 0;
  const max = addMonths(now.year, now.month, 1);
  const names = new Map(snapshot.members.map((member) => [member.id, member.displayName]));
  const rows = (summary?.results ?? []).filter((result) => filter === "alles" || result.kind === filter);
  const visibleExpenses = (bundle?.expenses ?? []).filter((expense) => {
    const category = snapshot.categories.find((item) => item.id === expense.categoryId);
    return category?.kind === "variabel" && (filter === "alles" || filter === "variabel");
  });

  return (
    <div className="grid w-full min-w-0 gap-5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <button type="button" aria-label="Vorige maand" className="grid size-11 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) <= monthIndex(2024, 1)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, -1))}>
          <ChevronLeft />
        </button>
        <h1 className="min-w-0 text-center text-xl font-bold tracking-tight break-words">{monthTitle(cursor.year, cursor.month)}</h1>
        <button type="button" aria-label="Volgende maand" className="grid size-11 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) >= monthIndex(max.year, max.month)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, 1))}>
          <ChevronRight />
        </button>
      </div>
      <PageHint id="maand">
        Hier zie je of deze maand binnen het budget blijft. Variabel is wat jullie zelf boeken. Vaste lasten tellen vanzelf mee. Onderaan sluit je de maand af. Wat dan overblijft, gaat naar de spaarpot.
      </PageHint>

      {summary && variable && fixed ? (
        <Card className="grid gap-4 p-4">
          <div>
            <p className="text-[13px] text-muted-foreground">{close ? (close.succeeded ? "Afgesloten, gelukt" : "Afgesloten, niet gehaald") : summary.succeeded ? "Op koers" : "Over het totaal"}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatEuro(summary.totalSpentCents)}</p>
            <p className="text-sm text-muted-foreground">van {formatEuro(summary.totalBudgetCents)} totaal</p>
          </div>
          <Meter label="Variabel" spent={variable.spent} budget={variable.budget} />
          <Meter label="Vaste lasten" spent={fixed.spent} budget={fixed.budget} />
        </Card>
      ) : (
        <Card className="p-4 text-sm text-muted-foreground">Deze maand laden…</Card>
      )}

      <div className="grid w-full min-w-0 grid-cols-3 gap-2 rounded-xl bg-card p-1" role="tablist" aria-label="Soort uitgaven">
        {([
          ["variabel", "Variabel"],
          ["vast", "Vast"],
          ["alles", "Alles"],
        ] as const).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={filter === value} className={`h-9 min-w-0 rounded-lg px-1 text-sm font-medium ${filter === value ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setFilter(value)}>
            {label}
          </button>
        ))}
      </div>

      <Card>
        <ul className="divide-y divide-border">
          {rows.map((result) => {
            const category = snapshot.categories.find((item) => item.id === result.categoryId);
            const ratio = result.budgetCents <= 0 ? 0 : Math.min(Math.max(result.spentCents, 0) / result.budgetCents, 1);
            const over = result.spentCents > result.budgetCents;
            return (
              <li key={result.categoryId} className="px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryIcon name={category?.icon ?? "Ellipsis"} color={category?.color ?? "#8E8E93"} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <span className="min-w-0 break-words font-medium">{result.name}</span>
                      <span className={`shrink-0 tabular-nums text-sm ${over ? "text-[#FF3B30]" : "text-muted-foreground"}`}>
                        {formatEuro(result.spentCents)}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                      <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: over ? "#FF3B30" : category?.color ?? "#34C759" }} />
                    </div>
                    <p className="mt-1 text-[12px] break-words text-muted-foreground">{result.kind === "vast" ? "vast maandbedrag, hoeft niet geboekt" : `budget ${formatEuro(result.budgetCents)}${result.potCents > 0 ? ` · ${formatEuro(result.potCents)} naar de pot bij afsluiten` : ""}`}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Boekingen</h2>
        {filter === "vast" ? (
          <Card className="px-4 py-6 text-sm text-muted-foreground">Vaste lasten boek je niet. Het maandbedrag telt vanzelf mee.</Card>
        ) : visibleExpenses.length === 0 ? (
          <Card className="px-4 py-6 text-sm text-muted-foreground">Nog geen boekingen in deze selectie.</Card>
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {visibleExpenses.map((expense) => {
                const category = snapshot.categories.find((item) => item.id === expense.categoryId);
                return (
                  <li key={expense.id}>
                    <button type="button" className="flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left" onClick={() => setEditing(expense)}>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-medium">{expense.merchant || category?.name}</span>
                        <span className="block break-words text-[13px] text-muted-foreground">
                          {shortDate(expense.spentOn)} · {category?.name}
                          {expense.note ? ` · ${expense.note}` : ""} · {names.get(expense.createdBy)}
                        </span>
                      </span>
                      <span className={`shrink-0 tabular-nums font-semibold ${expense.amountCents < 0 ? "text-[#34C759]" : ""}`}>{formatEuro(expense.amountCents)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      {canClose ? (
        <Button nativeButton={false} className="h-12 text-base" render={<Link href={`/afsluiten?jaar=${cursor.year}&maand=${cursor.month}`} />}>
          {close ? "Bekijk afsluiting" : "Maand afsluiten"}
        </Button>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Een toekomstige maand kun je nog niet afsluiten.</p>
      )}
      <ExpenseDialog expense={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
