import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { assertCategoryKind, assertUniqueName, cleanCategoryName, nextAppearance, nextSlug } from "@/lib/category-rules";
import { inMonth, todayISO } from "@/lib/dates";
import type { ExportSource } from "@/lib/export";
import { evaluateBadges, mergeBadges, resolveBudget, summarizeMonth } from "@/lib/gamification";
import { buildDemoState, DEMO_HARM_ID, DEMO_PARTNER_ID, type DemoState } from "@/lib/seed";
import type { AppSnapshot, CategoryPatch, ExpensePatch, MonthKey, NewCategory, NewExpense } from "@/lib/types";

const listeners = new Set<() => void>();

let chain: Promise<unknown> = Promise.resolve();
let cache: DemoState | null = null;

function stateFile(): string {
  return process.env.DEMO_STATE_PATH ?? path.join(process.cwd(), "data", "demo-state.json");
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeDemo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readState(): DemoState {
  if (cache) return cache;
  try {
    cache = JSON.parse(readFileSync(stateFile(), "utf8")) as DemoState;
    return cache;
  } catch {
    cache = buildDemoState();
    writeState(cache);
    return cache;
  }
}

function writeState(state: DemoState): void {
  const file = stateFile();
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(state));
  cache = state;
}

function withState<T>(fn: (state: DemoState) => T, dirty = true): Promise<T> {
  const run = chain.then(() => {
    const draft = structuredClone(readState());
    const result = fn(draft);
    if (dirty) {
      writeState(draft);
      notify();
    }
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function assertMember(state: DemoState, userId: string): void {
  if (!state.profiles.some((profile) => profile.id === userId)) {
    throw new Error("Onbekende gebruiker");
  }
}

function view(state: DemoState, userId: string, months: MonthKey[]): AppSnapshot {
  const me = state.profiles.find((profile) => profile.id === userId);
  if (!me || !me.householdId) throw new Error("Geen huishouden");
  return {
    me,
    household: state.household,
    members: state.profiles,
    categories: state.categories,
    closes: state.closes,
    badges: state.badges,
    invites: state.invites
      .filter((invite) => !invite.acceptedBy)
      .map((invite) => ({ code: invite.code, expiresAt: invite.expiresAt, acceptedBy: null })),
    months: months.map((month) => ({
      year: month.year,
      month: month.month,
      expenses: state.expenses
        .filter((expense) => inMonth(expense.spentOn, month.year, month.month))
        .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt)),
      budgetRows: state.budgetRows.filter((row) => row.year === month.year && row.month === month.month),
    })),
  };
}

function refreshBadges(state: DemoState, earnedAt: string): void {
  const awards = evaluateBadges({
    closes: state.closes,
    memberCount: state.profiles.length,
    expenseCount: state.expenses.length,
  });
  state.badges = mergeBadges(state.badges, awards, earnedAt);
}

function recompute(state: DemoState, year: number, month: number): void {
  const index = state.closes.findIndex((item) => item.year === year && item.month === month);
  if (index === -1) {
    refreshBadges(state, new Date().toISOString());
    return;
  }
  const existing = state.closes[index];
  const summary = summarizeMonth({
    categories: state.categories,
    budgetRows: state.budgetRows,
    expenses: state.expenses,
    year,
    month,
  });
  state.closes[index] = {
    ...existing,
    ...summary,
    id: existing.id,
    closedAt: existing.closedAt,
    closedBy: existing.closedBy,
    newBadgeIds: existing.newBadgeIds,
  };
  refreshBadges(state, new Date().toISOString());
}

function validateExpense(state: DemoState, input: NewExpense): void {
  if (!state.categories.some((category) => category.id === input.categoryId && !category.archived)) {
    throw new Error("Kies een categorie");
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents === 0 || Math.abs(input.amountCents) > 10_000_000) {
    throw new Error("Vul een bedrag in");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.spentOn)) throw new Error("Datum klopt niet");
  if (input.merchant.trim().length > 80) throw new Error("De winkelnaam is te lang");
  if ((input.note ?? "").length > 200) throw new Error("De notitie is te lang");
}

export const demoUsers = [
  { id: DEMO_HARM_ID, displayName: "Harm" },
  { id: DEMO_PARTNER_ID, displayName: "Partner" },
];

export function demoState(userId: string, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    return view(state, userId, months);
  }, false);
}

export function demoAddExpense(userId: string, input: NewExpense, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    validateExpense(state, input);
    const now = new Date().toISOString();
    state.expenses.push({
      id: crypto.randomUUID(),
      categoryId: input.categoryId,
      amountCents: input.amountCents,
      merchant: input.merchant.trim(),
      note: (input.note ?? "").trim(),
      spentOn: input.spentOn,
      createdBy: userId,
      fixed: Boolean(input.fixed),
      createdAt: now,
      updatedAt: now,
    });
    const [year, month] = input.spentOn.split("-").map(Number);
    recompute(state, year, month);
    return view(state, userId, months);
  });
}

export function demoUpdateExpense(
  userId: string,
  expenseId: string,
  patch: ExpensePatch,
  months: MonthKey[],
): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const expense = state.expenses.find((item) => item.id === expenseId);
    if (!expense) throw new Error("Uitgave niet gevonden");
    const next = {
      categoryId: patch.categoryId ?? expense.categoryId,
      amountCents: patch.amountCents ?? expense.amountCents,
      merchant: patch.merchant ?? expense.merchant,
      note: patch.note ?? expense.note,
      spentOn: patch.spentOn ?? expense.spentOn,
    };
    validateExpense(state, next);
    const previousDate = expense.spentOn;
    Object.assign(expense, next, { merchant: next.merchant.trim(), note: next.note.trim(), updatedAt: new Date().toISOString() });
    for (const date of new Set([previousDate, expense.spentOn])) {
      const [year, month] = date.split("-").map(Number);
      recompute(state, year, month);
    }
    return view(state, userId, months);
  });
}

export function demoDeleteExpense(userId: string, expenseId: string, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const expense = state.expenses.find((item) => item.id === expenseId);
    if (!expense) throw new Error("Uitgave niet gevonden");
    state.expenses = state.expenses.filter((item) => item.id !== expenseId);
    const [year, month] = expense.spentOn.split("-").map(Number);
    recompute(state, year, month);
    return view(state, userId, months);
  });
}

export function demoSetBudget(
  userId: string,
  input: { categoryId: string; year: number; month: number; amountCents: number; updateDefault: boolean },
  months: MonthKey[],
): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const category = state.categories.find((item) => item.id === input.categoryId);
    if (!category) throw new Error("Categorie niet gevonden");
    if (!Number.isInteger(input.amountCents) || input.amountCents < 0 || input.amountCents > 10_000_000) {
      throw new Error("Budget klopt niet");
    }
    const existing = state.budgetRows.find(
      (row) => row.categoryId === input.categoryId && row.year === input.year && row.month === input.month,
    );
    if (existing) existing.amountCents = input.amountCents;
    else {
      state.budgetRows.push({
        id: crypto.randomUUID(),
        categoryId: input.categoryId,
        year: input.year,
        month: input.month,
        amountCents: input.amountCents,
      });
    }
    if (input.updateDefault) category.defaultBudgetCents = input.amountCents;
    recompute(state, input.year, input.month);
    return view(state, userId, months);
  });
}

function assertBudgetAmount(amountCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents < 0 || amountCents > 10_000_000) {
    throw new Error("Budget klopt niet");
  }
}

export function demoAddCategory(userId: string, input: NewCategory, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const name = cleanCategoryName(input.name);
    const kind = assertCategoryKind(input.kind);
    assertBudgetAmount(input.amountCents);
    assertUniqueName(name, state.categories);
    const look = nextAppearance(kind, state.categories.map((category) => category.icon));
    state.categories.push({
      id: crypto.randomUUID(),
      slug: nextSlug(name, state.categories.map((category) => category.slug)),
      name,
      kind,
      icon: look.icon,
      color: look.color,
      sortOrder: state.categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 10,
      quick: kind === "variabel",
      defaultBudgetCents: input.amountCents,
      archived: false,
    });
    recompute(state, input.year, input.month);
    return view(state, userId, months);
  });
}

export function demoSaveCategory(userId: string, input: CategoryPatch, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const category = state.categories.find((item) => item.id === input.categoryId);
    if (!category) throw new Error("Categorie niet gevonden");
    const name = cleanCategoryName(input.name);
    const kind = assertCategoryKind(input.kind);
    assertUniqueName(name, state.categories, category.id);
    category.name = name;
    category.kind = kind;
    category.archived = input.archived;
    if (kind === "variabel") category.quick = true;
    recompute(state, input.year, input.month);
    return view(state, userId, months);
  });
}

export function demoBookFixed(
  userId: string,
  input: { year: number; month: number; categoryId?: string },
  months: MonthKey[],
): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const targets = state.categories.filter(
      (category) => category.kind === "vast" && !category.archived && (!input.categoryId || category.id === input.categoryId),
    );
    const today = todayISO();
    const inThisMonth = today.startsWith(`${input.year}-${String(input.month).padStart(2, "0")}`);
    const spentOn = inThisMonth ? today : `${input.year}-${String(input.month).padStart(2, "0")}-01`;
    for (const category of targets) {
      const already = state.expenses.some(
        (expense) => expense.categoryId === category.id && inMonth(expense.spentOn, input.year, input.month),
      );
      if (already) continue;
      const stamp = new Date().toISOString();
      state.expenses.push({
        id: crypto.randomUUID(),
        categoryId: category.id,
        amountCents: resolveBudget(category, state.budgetRows, input.year, input.month),
        merchant: category.name,
        note: "Vaste last",
        spentOn,
        createdBy: userId,
        fixed: true,
        createdAt: stamp,
        updatedAt: stamp,
      });
    }
    recompute(state, input.year, input.month);
    return view(state, userId, months);
  });
}

export function demoCloseMonth(userId: string, year: number, month: number, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    if (state.closes.some((item) => item.year === year && item.month === month)) {
      throw new Error("Deze maand is al afgesloten");
    }
    const summary = summarizeMonth({
      categories: state.categories,
      budgetRows: state.budgetRows,
      expenses: state.expenses,
      year,
      month,
    });
    const before = new Set(state.badges.map((badge) => badge.id));
    const closedAt = new Date().toISOString();
    const snapshot = {
      ...summary,
      id: crypto.randomUUID(),
      closedAt,
      closedBy: userId,
      newBadgeIds: [] as string[],
    };
    state.closes.push(snapshot);
    const awards = evaluateBadges({
      closes: state.closes,
      memberCount: state.profiles.length,
      expenseCount: state.expenses.length,
    });
    snapshot.newBadgeIds = awards.filter((award) => !before.has(award.id)).map((award) => award.id);
    state.badges = mergeBadges(state.badges, awards, closedAt);
    return view(state, userId, months);
  });
}

export function demoCreateInvite(userId: string, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    do {
      code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
    } while (state.invites.some((invite) => invite.code === code));
    const expires = new Date();
    expires.setDate(expires.getDate() + 14);
    state.invites.push({ code, expiresAt: expires.toISOString(), createdBy: userId, acceptedBy: null });
    return view(state, userId, months);
  });
}

export function demoUpdateProfile(userId: string, displayName: string, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const name = displayName.trim();
    if (name.length < 1 || name.length > 40) throw new Error("Vul een naam in");
    const profile = state.profiles.find((item) => item.id === userId);
    if (profile) profile.displayName = name;
    return view(state, userId, months);
  });
}

export function demoUpdateHousehold(userId: string, name: string, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    assertMember(state, userId);
    const next = name.trim();
    if (next.length < 1 || next.length > 60) throw new Error("Vul een naam in");
    state.household.name = next;
    return view(state, userId, months);
  });
}

export function demoExport(userId: string): Promise<ExportSource> {
  return withState((state) => {
    assertMember(state, userId);
    return {
      exportedAt: new Date().toISOString(),
      householdName: state.household.name,
      members: state.profiles.map((profile) => ({ id: profile.id, name: profile.displayName })),
      categories: state.categories,
      expenses: state.expenses,
      budgetRows: state.budgetRows,
      closes: state.closes,
    };
  }, false);
}

export function demoReset(userId: string, months: MonthKey[]): Promise<AppSnapshot> {
  return withState((state) => {
    const fresh = buildDemoState();
    state.household = fresh.household;
    state.profiles = fresh.profiles;
    state.categories = fresh.categories;
    state.budgetRows = fresh.budgetRows;
    state.expenses = fresh.expenses;
    state.closes = fresh.closes;
    state.badges = fresh.badges;
    state.invites = fresh.invites;
    const resolved = state.profiles.some((profile) => profile.id === userId) ? userId : DEMO_HARM_ID;
    return view(state, resolved, months);
  });
}

export function __clearDemoCacheForTests(): void {
  cache = null;
}
