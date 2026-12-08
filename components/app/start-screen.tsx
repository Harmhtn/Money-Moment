"use client";

import { ExpenseDialog } from "@/components/app/expense-dialog";
import { PageHint } from "@/components/app/page-hint";
import { useHousehold } from "@/components/app/provider";
import { Card, CategoryIcon, CategoryPicker, FieldLabel, Meter } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currentMonth, monthTitle, shortDate, todayISO } from "@/lib/dates";
import { currentStreak, potBalance, summarizeMonth, variableTotals } from "@/lib/gamification";
import { haptic } from "@/lib/haptic";
import { formatEuro, parseEuroToCents } from "@/lib/money";
import type { Expense } from "@/lib/types";
import { Flame } from "lucide-react";
import { useEffect, useState } from "react";

const LAST_CATEGORY = "moneymoment.lastCategory";

export function StartScreen() {
  const app = useHousehold();
  const snapshot = app.snapshot;
  const [today, setToday] = useState(todayISO());
  const [amount, setAmount] = useState("");
  const [refund, setRefund] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem(LAST_CATEGORY);
    if (stored) setCategoryId(stored);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayISO()), 60_000);
    const onVisible = () => setToday(todayISO());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const now = currentMonth();
  useEffect(() => {
    app.ensureMonth(now.year, now.month);
  }, [app, now.year, now.month, today]);

  if (!snapshot) return null;
  const bundle = snapshot.months.find((item) => item.year === now.year && item.month === now.month);
  const summary = bundle
    ? summarizeMonth({
        categories: snapshot.categories,
        budgetRows: bundle.budgetRows,
        expenses: bundle.expenses,
        year: now.year,
        month: now.month,
      })
    : null;
  const variable = summary ? variableTotals(summary) : null;
  const names = new Map(snapshot.members.map((member) => [member.id, member.displayName]));
  const todayExpenses = (bundle?.expenses ?? []).filter((expense) => expense.spentOn === today);
  const closed = snapshot.closes.some((item) => item.year === now.year && item.month === now.month);
  const streak = currentStreak(snapshot.closes);
  const pot = potBalance(snapshot.closes);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseEuroToCents(amount);
    if (parsed == null || parsed === 0) {
      setError("Vul een bedrag in, bijvoorbeeld 22,40");
      return;
    }
    if (!categoryId) {
      setError("Kies een categorie");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await app.addExpense({
        categoryId,
        amountCents: refund ? -Math.abs(parsed) : Math.abs(parsed),
        merchant,
        note,
        spentOn: date,
      });
      window.localStorage.setItem(LAST_CATEGORY, categoryId);
      haptic(10);
      setAmount("");
      setMerchant("");
      setNote("");
      setRefund(false);
      setDate(todayISO());
      setNotice(date === todayISO() ? "Geboekt" : `Geboekt op ${shortDate(date)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Opslaan mislukt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header>
        <p className="text-sm text-muted-foreground">{snapshot.household.name}</p>
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">{monthTitle(now.year, now.month)}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1">
            <Flame size={16} className="text-[#FF9500]" />
            {streak === 0 ? "Nog geen reeks" : streak === 1 ? "1 maand gelukt" : `${streak} maanden gelukt`}
          </span>
          <span className="rounded-full bg-card px-3 py-1 tabular-nums text-muted-foreground">Spaarpot {formatEuro(pot)}</span>
        </div>
      </header>
      <PageHint id="start">
        Hier boek je een variabele uitgave. Vul het bedrag in, kies een categorie en tik op Bewaar. Winkel en notitie mogen, maar hoeven niet. Geld terug boek je met Teruggave.
      </PageHint>

      {closed ? (
        <p className="rounded-2xl bg-card px-4 py-3 text-sm text-muted-foreground">
          Deze maand is afgesloten. Een nieuwe uitgave rekenen we meteen opnieuw mee.
        </p>
      ) : null}

      <Card className="p-4">
        <form className="grid min-w-0 gap-3" onSubmit={(event) => void save(event)}>
          <div className="flex min-w-0 items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <FieldLabel htmlFor="bedrag">Bedrag</FieldLabel>
              <Input
                id="bedrag"
                data-testid="amount"
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                placeholder="0,00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="h-14 w-full min-w-0 max-w-full border-0 bg-transparent px-0 text-4xl font-semibold tabular-nums shadow-none focus-visible:ring-0 md:text-4xl"
                aria-describedby="bedrag-hulp"
              />
            </div>
            <button
              type="button"
              aria-pressed={refund}
              onClick={() => setRefund((value) => !value)}
              className={`mb-1 h-11 rounded-full px-3 text-sm font-medium ${refund ? "bg-[#34C759] text-white" : "bg-secondary"}`}
            >
              Teruggave
            </button>
          </div>
          <p id="bedrag-hulp" className="sr-only">
            Gebruik een komma, bijvoorbeeld 22,40. Teruggave maakt het bedrag negatief.
          </p>
          <CategoryPicker
            categories={snapshot.categories}
            value={categoryId}
            onChange={(id) => {
              setCategoryId(id);
              haptic(8);
            }}
          />
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
            <div>
              <FieldLabel htmlFor="winkel">Winkel, optioneel</FieldLabel>
              <Input id="winkel" placeholder="Nettorama" value={merchant} onChange={(event) => setMerchant(event.target.value)} className="h-12 text-base md:text-base" />
            </div>
            <div>
              <FieldLabel htmlFor="datum">Datum</FieldLabel>
              <Input id="datum" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-12 text-base md:text-base" required />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="notitie">Notitie, optioneel</FieldLabel>
            <Input id="notitie" data-testid="note" placeholder="Bijvoorbeeld weekboodschappen" value={note} onChange={(event) => setNote(event.target.value)} className="h-12 text-base md:text-base" maxLength={200} />
          </div>
          {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}
          {notice ? <p className="text-sm text-[#34C759]" role="status">{notice}</p> : null}
          <Button type="submit" data-testid="save-expense" className="h-12 text-base font-semibold" disabled={busy || !categoryId}>
            Bewaar
          </Button>
        </form>
      </Card>

      {variable ? <Card className="p-4"><Meter label="Variabel deze maand" spent={variable.spent} budget={variable.budget} /></Card> : null}

      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Vandaag</h2>
        {todayExpenses.length === 0 ? (
          <Card className="px-4 py-6 text-sm text-muted-foreground">Nog niets vandaag. Bedrag, categorie, bewaar.</Card>
        ) : (
          <Card>
            <ul data-testid="expense-list" className="divide-y divide-border">
              {todayExpenses.map((expense) => {
                const category = snapshot.categories.find((item) => item.id === expense.categoryId);
                return (
                  <li key={expense.id}>
                    <button type="button" className="flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left active:bg-black/5" onClick={() => setEditing(expense)}>
                      <CategoryIcon name={category?.icon ?? "Ellipsis"} color={category?.color ?? "#8E8E93"} />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-medium">{expense.merchant || category?.name}</span>
                        <span className="block break-words text-[13px] text-muted-foreground">
                          {category?.name}
                          {expense.note ? ` · ${expense.note}` : ""} · {names.get(expense.createdBy) ?? "Een van jullie"}
                        </span>
                      </span>
                      <span className={`tabular-nums font-semibold ${expense.amountCents < 0 ? "text-[#34C759]" : ""}`}>
                        {formatEuro(expense.amountCents)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>
      <ExpenseDialog expense={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
