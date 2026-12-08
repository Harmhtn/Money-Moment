import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BADGES, CATEGORY_TEMPLATES, STARTER_CATEGORIES } from "./catalog";
import { addMonths, todayISO } from "./dates";
import {
  currentStreak,
  evaluateBadges,
  hasWeekWithout,
  maxStreak,
  potBalance,
  summarizeMonth,
} from "./gamification";
import { formatEuro, parseEuroToCents } from "./money";
import { buildDemoState, DEMO_HARM_ID } from "./seed";
import type { Category, CloseSnapshot, Expense } from "./types";

const categories: Category[] = CATEGORY_TEMPLATES.map((template) => ({
  ...template,
  id: template.slug,
  archived: false,
}));

function expense(partial: Partial<Expense> & Pick<Expense, "categoryId" | "amountCents" | "spentOn">): Expense {
  return {
    id: partial.id ?? crypto.randomUUID(),
    merchant: partial.merchant ?? "Test",
    note: partial.note ?? "",
    createdBy: partial.createdBy ?? "u",
    fixed: partial.fixed ?? false,
    createdAt: partial.createdAt ?? "2026-12-01T00:00:00.000Z",
    updatedAt: partial.updatedAt ?? "2026-12-01T00:00:00.000Z",
    ...partial,
  };
}

test("Dutch money parses and formats", () => {
  assert.equal(parseEuroToCents("22,40"), 2240);
  assert.equal(parseEuroToCents("22.40"), 2240);
  assert.equal(parseEuroToCents("22,4"), 2240);
  assert.equal(parseEuroToCents("€ 1.234,50"), null);
  assert.equal(parseEuroToCents("1234,50"), 123450);
  assert.equal(parseEuroToCents(""), null);
  assert.equal(parseEuroToCents("0,00"), 0);
  assert.equal(formatEuro(2240), "€ 22,40");
  assert.equal(formatEuro(-415), "−€ 4,15");
  assert.equal(formatEuro(587482), "€ 5.874,82");
});

test("starting budgets match the household plan", () => {
  const vast = CATEGORY_TEMPLATES.filter((item) => item.kind === "vast").reduce((sum, item) => sum + item.defaultBudgetCents, 0);
  const variabel = CATEGORY_TEMPLATES.filter((item) => item.kind === "variabel").reduce((sum, item) => sum + item.defaultBudgetCents, 0);
  assert.equal(vast, 363482);
  assert.equal(variabel, 224000);
  assert.equal(vast + variabel, 587482);
});

test("a month succeeds on the exact budget and fails one cent over", () => {
  const only = categories.filter((item) => item.slug === "cadeaus");
  const base = { categories: only, budgetRows: [], year: 2026, month: 12 };
  const exact = summarizeMonth({
    ...base,
    expenses: [expense({ categoryId: "cadeaus", amountCents: 3000, spentOn: "2026-12-02" })],
  });
  assert.equal(exact.succeeded, true);
  assert.equal(exact.potAddedCents, 0);
  const over = summarizeMonth({
    ...base,
    expenses: [expense({ categoryId: "cadeaus", amountCents: 3001, spentOn: "2026-12-02" })],
  });
  assert.equal(over.succeeded, false);
  assert.equal(over.potAddedCents, 0);
});

test("overspend does not shrink the pot, refunds lower spending and are capped", () => {
  const picked = categories.filter((item) => item.slug === "boodschappen" || item.slug === "kleding");
  const summary = summarizeMonth({
    categories: picked,
    budgetRows: [],
    year: 2026,
    month: 12,
    expenses: [
      expense({ categoryId: "boodschappen", amountCents: 70000, spentOn: "2026-12-02" }),
      expense({ categoryId: "kleding", amountCents: 5000, spentOn: "2026-12-03" }),
      expense({ categoryId: "kleding", amountCents: -8000, spentOn: "2026-12-04" }),
    ],
  });
  const boodschappen = summary.results.find((item) => item.slug === "boodschappen");
  const kleding = summary.results.find((item) => item.slug === "kleding");
  assert.equal(boodschappen?.potCents, 0);
  assert.equal(kleding?.spentCents, -3000);
  assert.equal(kleding?.potCents, 15000);
  assert.equal(summary.potAddedCents, 15000);
  assert.equal(summary.totalSpentCents, 67000);
});

test("fixed costs count as their monthly amount and never feed the pot", () => {
  const picked = categories.filter((item) => item.slug === "hypotheek" || item.slug === "boodschappen");
  const summary = summarizeMonth({
    categories: picked,
    budgetRows: [],
    year: 2026,
    month: 12,
    expenses: [
      expense({ categoryId: "boodschappen", amountCents: 10000, spentOn: "2026-12-02" }),
      expense({ categoryId: "hypotheek", amountCents: 5000, spentOn: "2026-12-03", fixed: true }),
    ],
  });
  const hypotheek = summary.results.find((item) => item.slug === "hypotheek");
  assert.equal(hypotheek?.spentCents, 135609);
  assert.equal(hypotheek?.potCents, 0);
  assert.equal(summary.unbookedFixed, 0);
  assert.equal(summary.potAddedCents, 50000);
  assert.equal(summary.totalSpentCents, 10000 + 135609);
  assert.equal(summary.totalBudgetCents, 135609 + 60000);
  assert.equal(summary.succeeded, true);
});

test("week without eating out ignores refunds and needs seven clear days", () => {
  assert.equal(
    hasWeekWithout(
      [expense({ categoryId: "eten", amountCents: 1000, spentOn: "2026-12-01" })],
      "eten",
      2026,
      12,
    ),
    true,
  );
  const daily = Array.from({ length: 31 }, (_, index) =>
    expense({ categoryId: "eten", amountCents: 100, spentOn: `2026-12-${String(index + 1).padStart(2, "0")}` }),
  );
  assert.equal(hasWeekWithout(daily, "eten", 2026, 12), false);
  const refundOnly = [expense({ categoryId: "eten", amountCents: -500, spentOn: "2026-12-10" })];
  assert.equal(hasWeekWithout(refundOnly, "eten", 2026, 12), true);
});

test("streak breaks on a miss and on a gap, max streak stays for badges", () => {
  const months = [
    { year: 2026, month: 8, succeeded: true },
    { year: 2026, month: 9, succeeded: true },
    { year: 2026, month: 10, succeeded: true },
    { year: 2026, month: 11, succeeded: false },
  ];
  assert.equal(maxStreak(months), 3);
  assert.equal(currentStreak(months), 0);
  assert.equal(
    currentStreak([
      { year: 2026, month: 9, succeeded: true },
      { year: 2026, month: 11, succeeded: true },
    ]),
    1,
  );
  assert.equal(
    maxStreak([
      { year: 2026, month: 9, succeeded: true },
      { year: 2026, month: 11, succeeded: true },
    ]),
    1,
  );
});

test("demo seed has Nettorama, a refund, two closed months and a streak of two", () => {
  const now = new Date("2026-12-02T12:00:00+01:00");
  const state = buildDemoState(now);
  const today = todayISO(now);
  const nettorama = state.expenses.find((item) => item.merchant === "Nettorama" && item.amountCents === 2240 && item.spentOn === today);
  assert.ok(nettorama);
  assert.equal(nettorama.createdBy, DEMO_HARM_ID);
  assert.ok(state.expenses.some((item) => item.amountCents < 0 && item.merchant === "Lidl"));
  assert.equal(state.closes.length, 2);
  assert.equal(currentStreak(state.closes), 2);
  assert.ok(state.closes.every((item) => item.succeeded));
  assert.ok(potBalance(state.closes) > 0);
  const current = state.closes.find((item) => item.month === addMonths(2026, 12, 0).month && item.year === 2026);
  assert.equal(current, undefined);
  const badges = new Set(state.badges.map((badge) => badge.id));
  assert.ok(badges.has("eerste-maand"));
  assert.ok(badges.has("samen"));
  assert.ok(badges.has("week-thuis"));
  assert.ok(badges.has("boodschappen-gehaald"));
  assert.ok(badges.has("ruim-onder"));
  assert.ok(badges.has("netjes"));
  assert.ok(badges.has("pot-100"));
  assert.equal(badges.has("reeks-3"), false);
});

test("editing a closed month recomputes success", () => {
  const only = categories.filter((item) => item.slug === "contanten");
  const open = summarizeMonth({
    categories: only,
    budgetRows: [],
    year: 2026,
    month: 11,
    expenses: [expense({ categoryId: "contanten", amountCents: 500, spentOn: "2026-11-02" })],
  });
  assert.equal(open.succeeded, true);
  const afterDelete = summarizeMonth({ categories: only, budgetRows: [], year: 2026, month: 11, expenses: [] });
  assert.equal(afterDelete.totalSpentCents, 0);
  assert.equal(afterDelete.potAddedCents, 2000);
  const blown = summarizeMonth({
    categories: only,
    budgetRows: [{ id: "b", categoryId: "contanten", year: 2026, month: 11, amountCents: 2000 }],
    year: 2026,
    month: 11,
    expenses: [expense({ categoryId: "contanten", amountCents: 9000, spentOn: "2026-11-02" })],
  });
  assert.equal(blown.succeeded, false);
  assert.equal(blown.potAddedCents, 0);
});

test("badges use the longest streak and the pot as it grew", () => {
  const close = (month: number, succeeded: boolean, pot: number, extra: Partial<CloseSnapshot> = {}): CloseSnapshot => ({
    id: String(month),
    year: 2026,
    month,
    closedAt: "2026-12-01T00:00:00.000Z",
    closedBy: "u",
    results: [],
    totalSpentCents: 0,
    totalBudgetCents: 100,
    potAddedCents: pot,
    succeeded,
    weekThuis: false,
    ruimOnder: false,
    boodschappenGehaald: false,
    netjes: false,
    unbookedFixed: 0,
    emptyVariable: 0,
    newBadgeIds: [],
    ...extra,
  });
  const awards = evaluateBadges({
    closes: [close(1, true, 4000), close(2, true, 4000), close(3, true, 4000), close(4, false, 0)],
    memberCount: 2,
    expenseCount: 3,
  });
  const ids = awards.map((item) => item.id);
  assert.ok(ids.includes("reeks-3"));
  assert.equal(ids.includes("reeks-6"), false);
  assert.ok(ids.includes("pot-100"));
  assert.equal(ids.includes("pot-500"), false);
});

test("sql migration contains every category, budget and badge", () => {
  const init = readFileSync(new URL("../supabase/migrations/20261202120000_init.sql", import.meta.url), "utf8");
  const follow = readFileSync(new URL("../supabase/migrations/20261208180000_eigen_categorieen.sql", import.meta.url), "utf8");
  for (const sql of [init, follow]) {
    for (const category of STARTER_CATEGORIES) {
      const row = `('${category.slug}', '${category.name}', '${category.kind}', '${category.icon}', '${category.color}', ${category.sortOrder}, ${category.quick}, 0)`;
      assert.ok(sql.includes(row), category.slug);
    }
    assert.equal(sql.includes("135609"), false);
    assert.equal(sql.includes("Vitamientje"), false);
  }
  for (const badge of BADGES) {
    assert.ok(init.includes(`'${badge.id}'`), badge.id);
  }
  assert.ok(init.includes("grant select, insert, update on public.categories"));
  assert.ok(follow.includes("grant select, insert, update on public.categories"));
});
