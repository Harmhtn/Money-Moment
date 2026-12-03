"use client";

import { useHousehold } from "@/components/app/provider";
import { Card, CategoryIcon, FieldLabel } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addMonths, currentMonth, monthIndex, monthTitle } from "@/lib/dates";
import { resolveBudget } from "@/lib/gamification";
import { formatEuro, formatEuroInput, parseEuroToCents } from "@/lib/money";
import type { Category } from "@/lib/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

export function BudgetScreen() {
  const app = useHousehold();
  const snapshot = app.snapshot;
  const initial = currentMonth();
  const [cursor, setCursor] = useState(initial);
  const [editing, setEditing] = useState<Category | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    app.ensureMonth(cursor.year, cursor.month);
  }, [app, cursor.year, cursor.month]);

  if (!snapshot) return null;
  const bundle = snapshot.months.find((item) => item.year === cursor.year && item.month === cursor.month);
  const rows = bundle?.budgetRows ?? [];
  const now = currentMonth();
  const max = addMonths(now.year, now.month, 1);
  const groups = [
    { kind: "variabel" as const, title: "Variabel" },
    { kind: "vast" as const, title: "Vaste lasten" },
  ];

  function open(category: Category) {
    setEditing(category);
    setAmount(formatEuroInput(resolveBudget(category, rows, cursor.year, cursor.month)));
    setError(null);
  }

  async function save(updateDefault: boolean) {
    if (!editing) return;
    const parsed = parseEuroToCents(amount);
    if (parsed == null || parsed < 0) {
      setError("Vul een budget in, bijvoorbeeld 600");
      return;
    }
    setBusy(true);
    try {
      await app.setBudget({
        categoryId: editing.id,
        year: cursor.year,
        month: cursor.month,
        amountCents: parsed,
        updateDefault,
      });
      setEditing(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Opslaan mislukt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid w-full min-w-0 gap-5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <button type="button" aria-label="Vorige maand" className="grid size-11 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) <= monthIndex(2024, 1)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, -1))}>
          <ChevronLeft />
        </button>
        <div className="min-w-0 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Budget</h1>
          <p className="text-sm text-muted-foreground">{monthTitle(cursor.year, cursor.month)}</p>
        </div>
        <button type="button" aria-label="Volgende maand" className="grid size-11 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) >= monthIndex(max.year, max.month)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, 1))}>
          <ChevronRight />
        </button>
      </div>
      <p className="text-sm leading-5 text-muted-foreground">
        Variabele budgetten zijn de bedragen die jullie zelf boeken. Vaste lasten zijn een maandbedrag: dat telt vanzelf mee en hoeft niet geboekt te worden. Wat overblijft bij de variabele categorieën gaat bij de afsluiting naar de spaarpot.
      </p>
      {groups.map((group) => (
        <section key={group.kind}>
          <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">{group.title}</h2>
          <Card>
            <ul className="divide-y divide-border">
              {snapshot.categories
                .filter((category) => category.kind === group.kind && !category.archived)
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((category) => {
                  const amountCents = resolveBudget(category, rows, cursor.year, cursor.month);
                  const custom = rows.some((row) => row.categoryId === category.id);
                  return (
                    <li key={category.id}>
                      <button type="button" className="flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left" onClick={() => open(category)}>
                        <CategoryIcon name={category.icon} color={category.color} size={28} />
                        <span className="min-w-0 flex-1">
                          <span className="block break-words font-medium">{category.name}</span>
                          {custom ? <span className="text-[12px] text-muted-foreground">alleen deze maand aangepast</span> : null}
                        </span>
                        <span className="shrink-0 tabular-nums font-semibold">{formatEuro(amountCents)}</span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </Card>
        </section>
      ))}

      <Dialog open={editing != null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent position="bottom">
          <DialogHeader>
            <DialogTitle>{editing?.name}</DialogTitle>
            <DialogDescription>
              Alleen deze maand laat volgende maanden op het huidige standaardbudget. Deze maand en daarna past ook het startbedrag van nieuwe maanden aan.
            </DialogDescription>
          </DialogHeader>
          <FieldLabel htmlFor="budget-bedrag">Budget</FieldLabel>
          <Input id="budget-bedrag" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-12 text-base md:text-base" />
          {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}
          <Button className="h-12 text-base" disabled={busy} onClick={() => void save(false)}>
            Alleen deze maand
          </Button>
          <Button variant="secondary" className="h-12 text-base" disabled={busy} onClick={() => void save(true)}>
            Deze maand en daarna
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
