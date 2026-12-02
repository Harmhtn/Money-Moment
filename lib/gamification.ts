import { daysInMonth, inMonth, isoDate, monthIndex } from "@/lib/dates";
import type {
  BudgetRow,
  Category,
  CategoryResult,
  CloseSnapshot,
  EarnedBadge,
  Expense,
  MonthSummary,
} from "@/lib/types";

/**
 * Rules, shared by the app and the tests:
 * - A month is gelukt when total spending <= total budget of every category.
 * - Refunds are negative amounts and lower the total.
 * - The spaarpot receives the underspend of each included category.
 *   Included = every variable category, plus a fixed category only once it is booked.
 *   An unbooked fixed cost does not pour its whole budget into the pot.
 * - Overspend never subtracts from the pot.
 * - A net refund does not add more than the category budget to the pot.
 * - Budgets do not roll over. Each month is calculated on its own.
 * - The streak counts consecutive successful closed months, and a missing month breaks it.
 * - A failed month can still add underspend to the pot. It resets the streak.
 */

export function resolveBudget(category: Category, rows: BudgetRow[], year: number, month: number): number {
  const row = rows.find(
    (item) => item.categoryId === category.id && item.year === year && item.month === month,
  );
  return row ? row.amountCents : category.defaultBudgetCents;
}

export function spentOf(expenses: Expense[]): number {
  return expenses.reduce((sum, expense) => sum + expense.amountCents, 0);
}

export function summarizeMonth(input: {
  categories: Category[];
  budgetRows: BudgetRow[];
  expenses: Expense[];
  year: number;
  month: number;
}): MonthSummary {
  const monthExpenses = input.expenses.filter((expense) => inMonth(expense.spentOn, input.year, input.month));
  const active = input.categories.filter((category) => !category.archived);
  const results: CategoryResult[] = active.map((category) => {
    const own = monthExpenses.filter((expense) => expense.categoryId === category.id);
    const spentCents = spentOf(own);
    const budgetCents = resolveBudget(category, input.budgetRows, input.year, input.month);
    const included = category.kind === "variabel" || own.length > 0;
    let potCents = 0;
    if (included && budgetCents > 0) {
      const under = budgetCents - spentCents;
      potCents = under > 0 ? Math.min(budgetCents, under) : 0;
    }
    return {
      categoryId: category.id,
      slug: category.slug,
      name: category.name,
      kind: category.kind,
      spentCents,
      budgetCents,
      potCents,
      included,
    };
  });

  const totalSpentCents = results.reduce((sum, result) => sum + result.spentCents, 0);
  const totalBudgetCents = results.reduce((sum, result) => sum + result.budgetCents, 0);
  const potAddedCents = results.reduce((sum, result) => sum + result.potCents, 0);
  const eten = results.find((result) => result.slug === "eten");
  const etenId = eten?.categoryId;
  const weekThuis = etenId
    ? hasWeekWithout(monthExpenses, etenId, input.year, input.month)
    : false;
  const ruimOnder = results.some(
    (result) =>
      result.included &&
      result.budgetCents >= 5000 &&
      result.spentCents > 0 &&
      result.spentCents <= Math.floor(result.budgetCents / 2),
  );
  const boodschappen = results.find((result) => result.slug === "boodschappen");
  const boodschappenGehaald = Boolean(
    boodschappen &&
      monthExpenses.some((expense) => expense.categoryId === boodschappen.categoryId) &&
      boodschappen.spentCents <= boodschappen.budgetCents,
  );
  const variableWithBooking = new Set(
    monthExpenses
      .filter((expense) => active.some((category) => category.id === expense.categoryId && category.kind === "variabel"))
      .map((expense) => expense.categoryId),
  );
  const unbookedFixed = results.filter((result) => result.kind === "vast" && !result.included).length;
  const emptyVariable = results.filter(
    (result) => result.kind === "variabel" && !monthExpenses.some((expense) => expense.categoryId === result.categoryId),
  ).length;

  return {
    year: input.year,
    month: input.month,
    results,
    totalSpentCents,
    totalBudgetCents,
    potAddedCents,
    succeeded: totalSpentCents <= totalBudgetCents,
    weekThuis,
    ruimOnder,
    boodschappenGehaald,
    netjes: variableWithBooking.size >= 3,
    unbookedFixed,
    emptyVariable,
  };
}

export function hasWeekWithout(expenses: Expense[], etenCategoryId: string, year: number, month: number): boolean {
  const eaten = new Set(
    expenses
      .filter(
        (expense) =>
          expense.categoryId === etenCategoryId &&
          expense.amountCents > 0 &&
          inMonth(expense.spentOn, year, month),
      )
      .map((expense) => expense.spentOn),
  );
  const total = daysInMonth(year, month);
  for (let start = 1; start <= total - 6; start += 1) {
    let clear = true;
    for (let day = start; day < start + 7; day += 1) {
      if (eaten.has(isoDate(year, month, day))) {
        clear = false;
        break;
      }
    }
    if (clear) return true;
  }
  return false;
}

export function currentStreak(closes: Pick<CloseSnapshot, "year" | "month" | "succeeded">[]): number {
  const sorted = [...closes].sort((a, b) => monthIndex(a.year, a.month) - monthIndex(b.year, b.month));
  let streak = 0;
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const item = sorted[index];
    if (!item.succeeded) break;
    if (index < sorted.length - 1) {
      const gap = monthIndex(sorted[index + 1].year, sorted[index + 1].month) - monthIndex(item.year, item.month);
      if (gap !== 1) break;
    }
    streak += 1;
  }
  return streak;
}

export function maxStreak(closes: Pick<CloseSnapshot, "year" | "month" | "succeeded">[]): number {
  const sorted = [...closes].sort((a, b) => monthIndex(a.year, a.month) - monthIndex(b.year, b.month));
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const item of sorted) {
    const index = monthIndex(item.year, item.month);
    if (!item.succeeded) run = 0;
    else if (previous !== null && index === previous + 1 && run > 0) run += 1;
    else run = 1;
    best = Math.max(best, run);
    previous = index;
  }
  return best;
}

export function potBalance(closes: Pick<CloseSnapshot, "potAddedCents">[]): number {
  return closes.reduce((sum, item) => sum + item.potAddedCents, 0);
}

export type BadgeAward = { id: string; year: number | null; month: number | null };

export function evaluateBadges(input: {
  closes: CloseSnapshot[];
  memberCount: number;
  expenseCount: number;
}): BadgeAward[] {
  const awards: BadgeAward[] = [];
  if (input.expenseCount > 0) awards.push({ id: "eerste-boeking", year: null, month: null });
  if (input.memberCount >= 2) awards.push({ id: "samen", year: null, month: null });

  const sorted = [...input.closes].sort((a, b) => monthIndex(a.year, a.month) - monthIndex(b.year, b.month));
  const firstSuccess = sorted.find((item) => item.succeeded);
  if (firstSuccess) awards.push({ id: "eerste-maand", year: firstSuccess.year, month: firstSuccess.month });

  const longest = maxStreak(sorted);
  if (longest >= 3) awards.push({ id: "reeks-3", year: null, month: null });
  if (longest >= 6) awards.push({ id: "reeks-6", year: null, month: null });
  if (longest >= 12) awards.push({ id: "reeks-12", year: null, month: null });

  const ruim = sorted.find((item) => item.ruimOnder);
  if (ruim) awards.push({ id: "ruim-onder", year: ruim.year, month: ruim.month });
  const boodschappen = sorted.find((item) => item.boodschappenGehaald);
  if (boodschappen) awards.push({ id: "boodschappen-gehaald", year: boodschappen.year, month: boodschappen.month });
  const week = sorted.find((item) => item.weekThuis);
  if (week) awards.push({ id: "week-thuis", year: week.year, month: week.month });
  const netjes = sorted.find((item) => item.netjes);
  if (netjes) awards.push({ id: "netjes", year: netjes.year, month: netjes.month });

  let running = 0;
  let hit100: CloseSnapshot | null = null;
  let hit500: CloseSnapshot | null = null;
  for (const item of sorted) {
    running += item.potAddedCents;
    if (!hit100 && running >= 10000) hit100 = item;
    if (!hit500 && running >= 50000) hit500 = item;
  }
  if (hit100) awards.push({ id: "pot-100", year: hit100.year, month: hit100.month });
  if (hit500) awards.push({ id: "pot-500", year: hit500.year, month: hit500.month });
  return awards;
}

export function mergeBadges(previous: EarnedBadge[], awards: BadgeAward[], earnedAt: string): EarnedBadge[] {
  return awards.map((award) => {
    const existing = previous.find((item) => item.id === award.id);
    return {
      id: award.id,
      earnedAt: existing?.earnedAt ?? earnedAt,
      year: award.year,
      month: award.month,
    };
  });
}

export function variableTotals(summary: MonthSummary): { spent: number; budget: number } {
  return summary.results
    .filter((result) => result.kind === "variabel")
    .reduce(
      (totals, result) => ({
        spent: totals.spent + result.spentCents,
        budget: totals.budget + result.budgetCents,
      }),
      { spent: 0, budget: 0 },
    );
}

export function fixedTotals(summary: MonthSummary): { spent: number; budget: number } {
  return summary.results
    .filter((result) => result.kind === "vast")
    .reduce(
      (totals, result) => ({
        spent: totals.spent + result.spentCents,
        budget: totals.budget + result.budgetCents,
      }),
      { spent: 0, budget: 0 },
    );
}
