"use client";

import { Confetti } from "@/components/app/confetti";
import { useHousehold } from "@/components/app/provider";
import { Card, Meter } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";
import { badgeById } from "@/lib/catalog";
import { compareMonth, currentMonth, monthName, monthTitle } from "@/lib/dates";
import { currentStreak, fixedTotals, summarizeMonth, variableTotals } from "@/lib/gamification";
import { formatEuro } from "@/lib/money";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function CloseScreen() {
  const params = useSearchParams();
  const year = Number(params.get("jaar"));
  const month = Number(params.get("maand"));
  const feast = params.get("feest") === "1";
  const app = useHousehold();
  const snapshot = app.snapshot;
  const [allowUnbooked, setAllowUnbooked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justClosed, setJustClosed] = useState(false);

  useEffect(() => {
    if (Number.isInteger(year) && Number.isInteger(month)) app.ensureMonth(year, month);
  }, [app, year, month]);

  if (!snapshot) return null;
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return <p className="text-muted-foreground">Deze maand bestaat niet.</p>;
  }
  const bundle = snapshot.months.find((item) => item.year === year && item.month === month);
  const live = bundle
    ? summarizeMonth({
        categories: snapshot.categories,
        budgetRows: bundle.budgetRows,
        expenses: bundle.expenses,
        year,
        month,
      })
    : null;
  const stored = snapshot.closes.find((item) => item.year === year && item.month === month) ?? null;
  const summary = stored ?? live;
  const now = currentMonth();
  const future = compareMonth({ year, month }, now) > 0;
  const showFeast = (feast || justClosed) && Boolean(summary?.succeeded);
  const variable = summary ? variableTotals(summary) : null;
  const fixed = summary ? fixedTotals(summary) : null;
  const streak = currentStreak(snapshot.closes);
  const blocked = Boolean(live && live.unbookedFixed > 0 && !allowUnbooked);

  async function closeMonth() {
    setBusy(true);
    setError(null);
    try {
      await app.closeMonth(year, month);
      setJustClosed(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Afsluiten mislukt");
    } finally {
      setBusy(false);
    }
  }

  async function bookAll() {
    setBusy(true);
    setError(null);
    try {
      await app.bookFixed({ year, month });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Boeken mislukt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <Confetti show={showFeast} />
      <header>
        <p className="text-sm text-muted-foreground">Maandafsluiting</p>
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">
          {stored ? (stored.succeeded ? `${monthName(year, month)} is gelukt` : `${monthName(year, month)} is niet gehaald`) : monthTitle(year, month)}
        </h1>
      </header>
      {!summary || !variable || !fixed ? (
        <Card className="p-4 text-sm text-muted-foreground">Deze maand laden…</Card>
      ) : (
        <>
          <Card className="grid gap-4 p-4">
            <div>
              <p className="text-3xl font-semibold tabular-nums">{formatEuro(summary.totalSpentCents)}</p>
              <p className="text-sm text-muted-foreground">van {formatEuro(summary.totalBudgetCents)}</p>
            </div>
            <Meter label="Variabel" spent={variable.spent} budget={variable.budget} />
            <Meter label="Vaste lasten" spent={fixed.spent} budget={fixed.budget} />
            <p className="text-sm">
              Naar de spaarpot: <span className="font-semibold tabular-nums">{formatEuro(summary.potAddedCents)}</span>
            </p>
            {stored ? <p className="text-sm text-muted-foreground">Reeks nu: {streak === 1 ? "1 maand" : `${streak} maanden`}.</p> : null}
          </Card>

          {!stored && live && live.unbookedFixed > 0 ? (
            <Card className="grid gap-3 p-4 text-sm">
              <p>Er zijn nog {live.unbookedFixed} vaste lasten zonder boeking. Die tellen als € 0 en gaan niet naar de spaarpot.</p>
              <Button className="h-11" disabled={busy} onClick={() => void bookAll()}>
                Boek alle vaste lasten
              </Button>
              <label className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 size-4" checked={allowUnbooked} onChange={(event) => setAllowUnbooked(event.target.checked)} />
                <span>Toch afsluiten zonder deze vaste lasten</span>
              </label>
            </Card>
          ) : null}

          {!stored && live && live.emptyVariable > 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">
              In {live.emptyVariable} variabele {live.emptyVariable === 1 ? "categorie staat" : "categorieën staat"} niets. Het hele budget daarvan gaat naar de spaarpot.
            </Card>
          ) : null}

          <section>
            <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Per categorie</h2>
            <Card>
              <ul className="divide-y divide-border">
                {summary.results.map((result) => {
                  const delta = result.budgetCents - result.spentCents;
                  return (
                    <li key={result.categoryId} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{result.name}</span>
                        <span className="text-[12px] text-muted-foreground">
                          {formatEuro(result.spentCents)} van {formatEuro(result.budgetCents)}
                          {!result.included ? " · niet meegeteld in de pot" : ""}
                        </span>
                      </span>
                      <span className={`shrink-0 tabular-nums ${!result.included ? "text-muted-foreground" : delta < 0 ? "text-[#FF3B30]" : "text-[#34C759]"}`}>
                        {!result.included ? "—" : delta < 0 ? formatEuro(delta) : `+${formatEuro(result.potCents)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>

          {stored && stored.newBadgeIds.length > 0 ? (
            <section>
              <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Nieuwe badges</h2>
              <div className="grid gap-2">
                {stored.newBadgeIds.map((id) => {
                  const badge = badgeById(id);
                  return (
                    <Card key={id} className="p-4">
                      <p className="font-medium">{badge?.name ?? id}</p>
                      <p className="mt-1 text-[13px] text-muted-foreground">{badge?.description}</p>
                    </Card>
                  );
                })}
              </div>
            </section>
          ) : null}

          {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}
          {!stored && !future ? (
            <Button className="h-12 text-base" disabled={busy || blocked || !live} onClick={() => void closeMonth()}>
              Sluit {monthName(year, month).toLowerCase()} af
            </Button>
          ) : null}
          {future ? <p className="text-sm text-muted-foreground">Deze maand is nog niet begonnen.</p> : null}
          <Button nativeButton={false} variant="secondary" className="h-12 text-base" render={<Link href="/maand" />}>
            Terug naar de maand
          </Button>
        </>
      )}
    </div>
  );
}
