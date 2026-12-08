"use client";

import { PageHint } from "@/components/app/page-hint";
import { useHousehold } from "@/components/app/provider";
import { Card } from "@/components/app/widgets";
import { BADGES, badgeById } from "@/lib/catalog";
import { monthTitle } from "@/lib/dates";
import { currentStreak, potBalance } from "@/lib/gamification";
import { formatEuro } from "@/lib/money";
import Link from "next/link";

export function PotScreen() {
  const snapshot = useHousehold().snapshot;
  if (!snapshot) return null;
  const pot = potBalance(snapshot.closes);
  const streak = currentStreak(snapshot.closes);
  const earned = new Set(snapshot.badges.map((badge) => badge.id));
  const history = [...snapshot.closes].sort((a, b) => b.year - a.year || b.month - a.month);

  return (
    <div className="grid w-full min-w-0 gap-5">
      <header>
        <p className="text-sm text-muted-foreground">MoneyMoment</p>
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Spaarpot</h1>
      </header>
      <PageHint id="spaarpot">
        De spaarpot groeit als jullie een maand afsluiten en er geld overblijft. Te veel uitgeven gaat er niet af. De reeks telt gelukte maanden zonder gat ertussen. Badges komen vanzelf.
      </PageHint>
      <Card className="p-5">
        <p className="text-[13px] text-muted-foreground">Opzij gezet uit wat overbleef</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums">{formatEuro(pot)}</p>
        <p className="mt-3 text-sm leading-5 text-muted-foreground">
          Bij een maandafsluiting gaat het restant van elke categorie naar de pot. Te veel uitgeven in een categorie gaat er niet af, en het budget begint de maand erop weer op nul.
        </p>
      </Card>
      <Card className="p-5">
        <p className="text-[13px] text-muted-foreground">Reeks</p>
        <p className="mt-1 text-6xl font-semibold tabular-nums">{streak}</p>
        <p className="text-sm text-muted-foreground">{streak === 1 ? "maand op rij gelukt" : "maanden op rij gelukt"}</p>
        <p className="mt-3 text-sm leading-5 text-muted-foreground">
          Een maand telt als gelukt wanneer alle uitgaven samen binnen het totaalbudget blijven. Een gemiste of niet afgesloten maand breekt de reeks.
        </p>
      </Card>
      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Badges</h2>
        <div className="grid gap-2">
          {BADGES.map((badge) => {
            const got = earned.has(badge.id);
            return (
              <Card key={badge.id} className={`p-4 ${got ? "" : "opacity-60"}`}>
                <p className="font-medium">{got ? badge.name : badge.name}</p>
                <p className="mt-1 text-[13px] leading-5 text-muted-foreground">{badgeById(badge.id)?.description}</p>
                <p className="mt-2 text-[12px] font-medium text-primary">{got ? "Behaald" : "Nog niet"}</p>
              </Card>
            );
          })}
        </div>
      </section>
      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Afgesloten maanden</h2>
        {history.length === 0 ? (
          <Card className="px-4 py-6 text-sm text-muted-foreground">Nog geen maand afgesloten. Dat doen jullie samen, aan het eind van de maand.</Card>
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {history.map((item) => (
                <li key={item.id}>
                  <Link href={`/afsluiten?jaar=${item.year}&maand=${item.month}`} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span>
                      <span className="block font-medium">{monthTitle(item.year, item.month)}</span>
                      <span className="text-[13px] text-muted-foreground">{item.succeeded ? "Gelukt" : "Niet gehaald"}</span>
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      <span className="block">{formatEuro(item.potAddedCents)}</span>
                      <span className="text-[12px] text-muted-foreground">naar de pot</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}
