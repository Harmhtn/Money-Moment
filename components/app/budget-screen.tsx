"use client";

import { PageHint } from "@/components/app/page-hint";
import { useHousehold } from "@/components/app/provider";
import { Card, CategoryIcon, FieldLabel } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addMonths, currentMonth, monthIndex, monthTitle } from "@/lib/dates";
import { resolveBudget } from "@/lib/gamification";
import { formatEuro, formatEuroInput, parseEuroToCents } from "@/lib/money";
import type { Category, CategoryKind } from "@/lib/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

type Editor = { mode: "edit"; category: Category } | { mode: "add" } | null;

export function BudgetScreen() {
  const app = useHousehold();
  const snapshot = app.snapshot;
  const initial = currentMonth();
  const [cursor, setCursor] = useState(initial);
  const [editor, setEditor] = useState<Editor>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CategoryKind>("variabel");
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
  const hidden = snapshot.categories.filter((category) => category.archived).sort((a, b) => a.sortOrder - b.sortOrder);

  function open(category: Category) {
    setEditor({ mode: "edit", category });
    setName(category.name);
    setKind(category.kind);
    setAmount(formatEuroInput(resolveBudget(category, rows, cursor.year, cursor.month)));
    setError(null);
  }

  function openAdd() {
    setEditor({ mode: "add" });
    setName("");
    setKind("variabel");
    setAmount("0,00");
    setError(null);
  }

  async function save(updateDefault: boolean) {
    if (!editor) return;
    const parsed = parseEuroToCents(amount);
    if (parsed == null || parsed < 0) {
      setError("Vul een budget in, bijvoorbeeld 600 of 0");
      return;
    }
    setBusy(true);
    try {
      if (editor.mode === "add") {
        await app.addCategory({ name, kind, amountCents: parsed, year: cursor.year, month: cursor.month });
      } else {
        await app.saveCategory({
          categoryId: editor.category.id,
          name,
          kind,
          archived: false,
          year: cursor.year,
          month: cursor.month,
        });
        await app.setBudget({
          categoryId: editor.category.id,
          year: cursor.year,
          month: cursor.month,
          amountCents: parsed,
          updateDefault,
        });
      }
      setEditor(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Opslaan mislukt");
    } finally {
      setBusy(false);
    }
  }

  async function hide() {
    if (editor?.mode !== "edit") return;
    setBusy(true);
    try {
      await app.saveCategory({
        categoryId: editor.category.id,
        name: editor.category.name,
        kind: editor.category.kind,
        archived: true,
        year: cursor.year,
        month: cursor.month,
      });
      setEditor(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Verbergen mislukt");
    } finally {
      setBusy(false);
    }
  }

  async function restore(category: Category) {
    setBusy(true);
    setError(null);
    try {
      await app.saveCategory({
        categoryId: category.id,
        name: category.name,
        kind: category.kind,
        archived: false,
        year: cursor.year,
        month: cursor.month,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Terugzetten mislukt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid w-full min-w-0 gap-5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <button type="button" aria-label="Vorige maand" className="grid size-11 shrink-0 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) <= monthIndex(2024, 1)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, -1))}>
          <ChevronLeft />
        </button>
        <div className="min-w-0 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Budget</h1>
          <p className="text-sm text-muted-foreground">{monthTitle(cursor.year, cursor.month)}</p>
        </div>
        <button type="button" aria-label="Volgende maand" className="grid size-11 shrink-0 place-items-center rounded-full bg-card disabled:opacity-30" disabled={monthIndex(cursor.year, cursor.month) >= monthIndex(max.year, max.month)} onClick={() => setCursor(addMonths(cursor.year, cursor.month, 1))}>
          <ChevronRight />
        </button>
      </div>
      <PageHint id="budget">
        Zet hier jullie eigen bedragen. Tik een categorie om het bedrag, de naam of variabel/vast te wijzigen. Verberg wat jullie niet gebruiken, of voeg een categorie toe. € 0 betekent dat elke boeking meteen te veel is.
      </PageHint>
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

      <Button type="button" variant="secondary" className="h-12 w-full whitespace-normal text-base" onClick={openAdd}>
        Categorie toevoegen
      </Button>

      {hidden.length > 0 ? (
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Verborgen</h2>
          <Card>
            <ul className="divide-y divide-border">
              {hidden.map((category) => (
                <li key={category.id} className="flex min-w-0 items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1 break-words text-sm">{category.name}</span>
                  <Button type="button" variant="secondary" className="h-10 shrink-0 whitespace-normal" disabled={busy} onClick={() => void restore(category)}>
                    Zet terug
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}
      {error && editor == null ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}

      <Dialog open={editor != null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        <DialogContent position="bottom">
          <DialogHeader>
            <DialogTitle>{editor?.mode === "add" ? "Nieuwe categorie" : "Categorie"}</DialogTitle>
            <DialogDescription>
              {editor?.mode === "add"
                ? "Het bedrag geldt vanaf deze maand. Later kun je één maand apart zetten."
                : "Alleen deze maand laat volgende maanden op het huidige standaardbudget. Deze maand en daarna past ook het startbedrag aan."}
            </DialogDescription>
          </DialogHeader>
          <FieldLabel htmlFor="categorie-naam">Naam</FieldLabel>
          <Input id="categorie-naam" value={name} onChange={(event) => setName(event.target.value)} className="h-12 text-base md:text-base" />
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Soort">
            {(["variabel", "vast"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                className={`h-11 rounded-lg text-sm font-medium ${kind === value ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
                onClick={() => setKind(value)}
              >
                {value === "variabel" ? "Variabel" : "Vast"}
              </button>
            ))}
          </div>
          <FieldLabel htmlFor="budget-bedrag">Budget</FieldLabel>
          <Input id="budget-bedrag" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-12 text-base md:text-base" />
          {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}
          {editor?.mode === "add" ? (
            <Button className="h-12 w-full whitespace-normal text-base" disabled={busy} onClick={() => void save(true)}>
              Bewaar
            </Button>
          ) : (
            <>
              <Button className="h-12 w-full whitespace-normal text-base" disabled={busy} onClick={() => void save(false)}>
                Alleen deze maand
              </Button>
              <Button variant="secondary" className="h-12 w-full whitespace-normal text-base" disabled={busy} onClick={() => void save(true)}>
                Deze maand en daarna
              </Button>
              <Button variant="ghost" className="h-11 w-full whitespace-normal text-[#FF3B30]" disabled={busy} onClick={() => void hide()}>
                Verberg deze categorie
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
