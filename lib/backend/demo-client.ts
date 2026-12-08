import type { ExportSource } from "@/lib/export";
import type { AppSnapshot, CategoryPatch, ExpensePatch, MonthKey, NewCategory, NewExpense } from "@/lib/types";

const USER_KEY = "moneymoment.demoUser";

export function demoUserId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(USER_KEY);
}

export function setDemoUser(userId: string): void {
  window.localStorage.setItem(USER_KEY, userId);
}

export function clearDemoUser(): void {
  window.localStorage.removeItem(USER_KEY);
}

async function post<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/demo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(json.error ?? "Er ging iets mis");
  return json;
}

function withUser(action: string, months: MonthKey[], extra: Record<string, unknown> = {}): Promise<AppSnapshot> {
  const userId = demoUserId();
  if (!userId) throw new Error("Kies eerst wie je bent");
  return post<AppSnapshot>({ action, userId, months, ...extra });
}

export const demoApi = {
  load: (months: MonthKey[]) => withUser("state", months),
  addExpense: (expense: NewExpense, months: MonthKey[]) => withUser("addExpense", months, { expense }),
  updateExpense: (expenseId: string, patch: ExpensePatch, months: MonthKey[]) =>
    withUser("updateExpense", months, { expenseId, patch }),
  deleteExpense: (expenseId: string, months: MonthKey[]) => withUser("deleteExpense", months, { expenseId }),
  addCategory: (category: NewCategory, months: MonthKey[]) => withUser("addCategory", months, { category }),
  saveCategory: (category: CategoryPatch, months: MonthKey[]) => withUser("saveCategory", months, { category }),
  setBudget: (
    budget: { categoryId: string; year: number; month: number; amountCents: number; updateDefault: boolean },
    months: MonthKey[],
  ) => withUser("setBudget", months, { budget }),
  bookFixed: (fixed: { year: number; month: number; categoryId?: string }, months: MonthKey[]) =>
    withUser("bookFixed", months, { fixed }),
  closeMonth: (year: number, month: number, months: MonthKey[]) => withUser("closeMonth", months, { year, month }),
  createInvite: (months: MonthKey[]) => withUser("createInvite", months),
  updateProfile: (displayName: string, months: MonthKey[]) => withUser("updateProfile", months, { displayName }),
  updateHousehold: (name: string, months: MonthKey[]) => withUser("updateHousehold", months, { name }),
  reset: (months: MonthKey[]) => withUser("reset", months),
  exportData: (): Promise<ExportSource> => {
    const userId = demoUserId();
    if (!userId) throw new Error("Kies eerst wie je bent");
    return post<ExportSource>({ action: "export", userId, months: [] });
  },
};
