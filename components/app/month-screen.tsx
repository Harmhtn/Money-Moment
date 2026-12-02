"use client";

import { ExpenseDialog } from "@/components/app/expense-dialog";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    if (filter === "alles") return true;
    const category = snapshot.categories.find((item) => item.id === expense.categoryId);
    return category?.kind === filter;
  });

  async function bookAll() {
    setBusy(true);
    setError(null);
    try {
      await app.bookFixed({ year: cursor.year, month: cursor.month });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Boeken mislukt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Vorige maand" className="grid size-11 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) <= monthIndex(2024, 1)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, -1))}>
          <ChevronLeft />
        </button>
        <h1 className="text-2xl font-bold tracking-tight">{monthTitle(cursor.year, cursor.month)}</h1>
        <button type="button" aria-label="Volgende maand" className="grid size-11 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) >= monthIndex(max.year, max.month)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, 1))}>
          <ChevronRight />
        </button>
      </div>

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

      <div className="grid grid-cols-3 gap-2 rounded-xl bg-card p-1" role="tablist" aria-label="Soort uitgaven">
        {([
          ["variabel", "Variabel"],
          ["vast", "Vast"],
          ["alles", "Alles"],
        ] as const).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={filter === value} className={`h-9 rounded-lg text-sm font-medium ${filter === value ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setFilter(value)}>
            {label}
          </button>
        ))}
      </div>

      {summary && summary.unbookedFixed > 0 && filter !== "variabel" ? (
        <Card className="grid gap-3 p-4 text-sm">
          <p>{summary.unbookedFixed} vaste lasten hebben nog geen boeking. Die tellen nu als € 0, en gaan niet naar de spaarpot.</p>
          <Button className="h-11" disabled={busy} onClick={() => void bookAll()}>
            Boek alle vaste lasten
          </Button>
        </Card>
      ) : null}
      {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}

      <Card>
        <ul className="divide-y divide-border">
          {rows.map((result) => {
            const category = snapshot.categories.find((item) => item.id === result.categoryId);
            const ratio = result.budgetCents <= 0 ? 0 : Math.min(Math.max(result.spentCents, 0) / result.budgetCents, 1);
            const over = result.spentCents > result.budgetCents;
            return (
              <li key={result.categoryId} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <CategoryIcon name={category?.icon ?? "Ellipsis"} color={category?.color ?? "#8E8E93"} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{result.name}</span>
                      <span className={`shrink-0 tabular-nums text-sm ${over ? "text-[#FF3B30]" : "text-muted-foreground"}`}>
                        {formatEuro(result.spentCents)}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                      <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: over ? "#FF3B30" : category?.color ?? "#34C759" }} />
                    </div>
                    <p className="mt-1 text-[12px] text-muted-foreground">budget {formatEuro(result.budgetCents)}{result.included && result.potCents > 0 ? ` · ${formatEuro(result.potCents)} naar de pot bij afsluiten` : ""}{result.kind === "vast" && !result.included ? " · nog niet geboekt" : ""}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Boekingen</h2>
        {visibleExpenses.length === 0 ? (
          <Card className="px-4 py-6 text-sm text-muted-foreground">Nog geen boekingen in deze selectie.</Card>
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {visibleExpenses.map((expense) => {
                const category = snapshot.categories.find((item) => item.id === expense.categoryId);
                return (
                  <li key={expense.id}>
                    <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setEditing(expense)}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{expense.merchant || category?.name}</span>
                        <span className="block truncate text-[13px] text-muted-foreground">
                          {shortDate(expense.spentOn)} · {category?.name} · {names.get(expense.createdBy)}
                        </span>
                      </span>
                      <span className={`tabular-nums font-semibold ${expense.amountCents < 0 ? "text-[#34C759]" : ""}`}>{formatEuro(expense.amountCents)}</span>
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
