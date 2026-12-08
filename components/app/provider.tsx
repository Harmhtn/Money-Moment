"use client";

import { demoApi, clearDemoUser, demoUserId, setDemoUser } from "@/lib/backend/demo-client";
import { supabaseApi } from "@/lib/backend/supabase";
import { currentMonth } from "@/lib/dates";
import { dataMode, type DataMode } from "@/lib/mode";
import type { AppSnapshot, CategoryPatch, ExpensePatch, MonthKey, NewCategory, NewExpense } from "@/lib/types";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type AppStatus = "loading" | "signed-out" | "confirm-email" | "needs-household" | "ready" | "error" | "unconfigured";

type HouseholdContextValue = {
  mode: DataMode;
  status: AppStatus;
  error: string | null;
  snapshot: AppSnapshot | null;
  clearError: () => void;
  ensureMonth: (year: number, month: number) => void;
  continueDemo: (userId: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createHousehold: (displayName: string, householdName: string) => Promise<void>;
  joinHousehold: (code: string, displayName: string) => Promise<void>;
  addExpense: (expense: NewExpense) => Promise<void>;
  updateExpense: (expenseId: string, patch: ExpensePatch) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  setBudget: (input: { categoryId: string; year: number; month: number; amountCents: number; updateDefault: boolean }) => Promise<void>;
  addCategory: (input: NewCategory) => Promise<void>;
  saveCategory: (input: CategoryPatch) => Promise<void>;
  bookFixed: (input: { year: number; month: number; categoryId?: string }) => Promise<void>;
  closeMonth: (year: number, month: number) => Promise<void>;
  createInvite: () => Promise<void>;
  updateProfile: (displayName: string) => Promise<void>;
  updateHousehold: (name: string) => Promise<void>;
  resetDemo: () => Promise<void>;
  exportData: () => Promise<import("@/lib/export").ExportSource>;
};

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

function withMonth(months: MonthKey[], year: number, month: number): MonthKey[] {
  if (months.some((item) => item.year === year && item.month === month)) return months;
  return [...months, { year, month }];
}

export function HouseholdProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<DataMode>(() => dataMode());
  const [status, setStatus] = useState<AppStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [monthKeys, setMonthKeys] = useState<MonthKey[]>(() => [currentMonth()]);
  const monthsRef = useRef(monthKeys);
  const request = useRef(0);
  const mutating = useRef(0);
  const readyOnce = useRef(false);

  const applySnapshot = useCallback((next: AppSnapshot) => {
    setSnapshot((current) => {
      if (!current) return next;
      const byKey = new Map(current.months.map((month) => [`${month.year}-${month.month}`, month]));
      for (const month of next.months) byKey.set(`${month.year}-${month.month}`, month);
      const merged = { ...next, months: [...byKey.values()] };
      return JSON.stringify(current) === JSON.stringify(merged) ? current : merged;
    });
    setStatus("ready");
    setError(null);
  }, []);

  const load = useCallback(async (months: MonthKey[]) => {
    if (mode === "supabase") return supabaseApi.load(months);
    return demoApi.load(months);
  }, [mode]);

  const refresh = useCallback(async () => {
    if (status !== "ready" || mutating.current > 0) return;
    const id = ++request.current;
    try {
      const next = await load(monthsRef.current);
      if (id !== request.current || mutating.current > 0) return;
      applySnapshot(next);
    } catch (caught) {
      if (id !== request.current) return;
      setError(caught instanceof Error ? caught.message : "Vernieuwen mislukt");
    }
  }, [applySnapshot, load, status]);

  const mutate = useCallback(
    async (work: (months: MonthKey[]) => Promise<AppSnapshot>, extra?: MonthKey) => {
      const months = extra ? withMonth(monthsRef.current, extra.year, extra.month) : monthsRef.current;
      if (extra) {
        monthsRef.current = months;
        setMonthKeys(months);
      }
      mutating.current += 1;
      const id = ++request.current;
      try {
        const next = await work(months);
        if (id === request.current) applySnapshot(next);
      } finally {
        mutating.current -= 1;
      }
    },
    [applySnapshot],
  );

  useEffect(() => {
    const nextMode = dataMode();
    setMode(nextMode);
    if (nextMode === "unconfigured") {
      setStatus("unconfigured");
      return;
    }
    let cancel = false;
    const months = monthsRef.current;
    const job =
      nextMode === "demo"
        ? demoUserId()
          ? demoApi.load(months).then((next) => ({ kind: "ready" as const, snapshot: next }))
          : Promise.resolve({ kind: "signed-out" as const })
        : supabaseApi.restore(months);
    job
      .then((result) => {
        if (cancel) return;
        if (result.kind === "ready") applySnapshot(result.snapshot);
        else setStatus(result.kind);
      })
      .catch((caught) => {
        if (cancel) return;
        setError(caught instanceof Error ? caught.message : "Laden mislukt");
        setStatus("error");
      });
    return () => {
      cancel = true;
    };
  }, [applySnapshot]);

  useEffect(() => {
    if (status !== "ready") return;
    if (!readyOnce.current) {
      readyOnce.current = true;
      return;
    }
    void refresh();
  }, [monthKeys, refresh, status]);

  useEffect(() => {
    if (status !== "ready") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 2000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    let stop = () => {};
    if (mode === "demo") {
      const source = new EventSource("/api/demo/events");
      source.onmessage = () => void refresh();
      stop = () => source.close();
    } else if (snapshot?.household.id) {
      let pending: ReturnType<typeof setTimeout> | undefined;
      stop = supabaseApi.subscribe(snapshot.household.id, () => {
        if (pending) clearTimeout(pending);
        pending = setTimeout(() => void refresh(), 80);
      });
    }
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      stop();
    };
  }, [mode, refresh, snapshot?.household.id, status]);

  const ensureMonth = useCallback((year: number, month: number) => {
    if (monthsRef.current.some((item) => item.year === year && item.month === month)) return;
    const next = [...monthsRef.current, { year, month }];
    monthsRef.current = next;
    setMonthKeys(next);
    const id = ++request.current;
    void load(next)
      .then((loaded) => {
        if (id !== request.current || mutating.current > 0) return;
        applySnapshot(loaded);
      })
      .catch((caught) => {
        if (id !== request.current) return;
        setError(caught instanceof Error ? caught.message : "Laden mislukt");
      });
  }, [applySnapshot, load]);

  const value = useMemo<HouseholdContextValue>(
    () => ({
      mode,
      status,
      error,
      snapshot,
      clearError: () => setError(null),
      ensureMonth,
      async continueDemo(userId) {
        setDemoUser(userId);
        applySnapshot(await demoApi.load(monthsRef.current));
      },
      async signIn(email, password) {
        const result = await supabaseApi.signIn(email, password, monthsRef.current);
        if (result.kind === "ready") applySnapshot(result.snapshot);
        else setStatus(result.kind);
      },
      async signUp(email, password) {
        const result = await supabaseApi.signUp(email, password);
        if (result.kind === "ready") applySnapshot(result.snapshot);
        else setStatus(result.kind);
      },
      async signOut() {
        if (mode === "demo") clearDemoUser();
        else await supabaseApi.signOut();
        setSnapshot(null);
        setStatus("signed-out");
      },
      async createHousehold(displayName, householdName) {
        applySnapshot(await supabaseApi.createHousehold(displayName, householdName, monthsRef.current));
      },
      async joinHousehold(code, displayName) {
        applySnapshot(await supabaseApi.joinHousehold(code, displayName, monthsRef.current));
      },
      addExpense: (expense) => {
        const [year, month] = expense.spentOn.split("-").map(Number);
        return mutate(
          (months) => (mode === "demo" ? demoApi.addExpense(expense, months) : supabaseApi.addExpense(expense, months)),
          { year, month },
        );
      },
      updateExpense: (expenseId, patch) => {
        const extra = patch.spentOn
          ? { year: Number(patch.spentOn.slice(0, 4)), month: Number(patch.spentOn.slice(5, 7)) }
          : undefined;
        return mutate(
          (months) =>
            mode === "demo"
              ? demoApi.updateExpense(expenseId, patch, months)
              : supabaseApi.updateExpense(expenseId, patch, months),
          extra,
        );
      },
      deleteExpense: (expenseId) =>
        mutate((months) => (mode === "demo" ? demoApi.deleteExpense(expenseId, months) : supabaseApi.deleteExpense(expenseId, months))),
      setBudget: (input) =>
        mutate(
          (months) => (mode === "demo" ? demoApi.setBudget(input, months) : supabaseApi.setBudget(input, months)),
          { year: input.year, month: input.month },
        ),
      addCategory: (input) =>
        mutate(
          (months) => (mode === "demo" ? demoApi.addCategory(input, months) : supabaseApi.addCategory(input, months)),
          { year: input.year, month: input.month },
        ),
      saveCategory: (input) =>
        mutate(
          (months) => (mode === "demo" ? demoApi.saveCategory(input, months) : supabaseApi.saveCategory(input, months)),
          { year: input.year, month: input.month },
        ),
      bookFixed: (input) =>
        mutate(
          (months) => (mode === "demo" ? demoApi.bookFixed(input, months) : supabaseApi.bookFixed(input, months)),
          input,
        ),
      closeMonth: (year, month) =>
        mutate(
          (months) => (mode === "demo" ? demoApi.closeMonth(year, month, months) : supabaseApi.closeMonth(year, month, months)),
          { year, month },
        ),
      createInvite: () => mutate((months) => (mode === "demo" ? demoApi.createInvite(months) : supabaseApi.createInvite(months))),
      updateProfile: (displayName) =>
        mutate((months) => (mode === "demo" ? demoApi.updateProfile(displayName, months) : supabaseApi.updateProfile(displayName, months))),
      updateHousehold: (name) =>
        mutate((months) => (mode === "demo" ? demoApi.updateHousehold(name, months) : supabaseApi.updateHousehold(name, months))),
      resetDemo: () => mutate((months) => demoApi.reset(months)),
      exportData: () => (mode === "demo" ? demoApi.exportData() : supabaseApi.exportData()),
    }),
    [applySnapshot, ensureMonth, mode, mutate, snapshot, status, error],
  );

  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>;
}

export function useHousehold(): HouseholdContextValue {
  const value = useContext(HouseholdContext);
  if (!value) throw new Error("useHousehold buiten de provider");
  return value;
}
