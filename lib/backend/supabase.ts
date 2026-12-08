import { assertCategoryKind, assertUniqueName, cleanCategoryName, nextAppearance, nextSlug } from "@/lib/category-rules";
import { daysInMonth, isoDate, todayISO } from "@/lib/dates";
import type { ExportSource } from "@/lib/export";
import { evaluateBadges, mergeBadges, resolveBudget, summarizeMonth } from "@/lib/gamification";
import type {
  AppSnapshot,
  Category,
  CloseSnapshot,
  EarnedBadge,
  Expense,
  CategoryPatch,
  ExpensePatch,
  MonthKey,
  NewCategory,
  NewExpense,
} from "@/lib/types";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Supabase is niet ingesteld");
  client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

type Session =
  | { kind: "signed-out" }
  | { kind: "needs-household" }
  | { kind: "confirm-email" }
  | { kind: "ready"; snapshot: AppSnapshot };

function translate(message: string): string {
  const known: [string, string][] = [
    ["Invalid login credentials", "E-mail of wachtwoord klopt niet"],
    ["User already registered", "Dit e-mailadres heeft al een account"],
    ["Email not confirmed", "Bevestig eerst de mail, en log daarna in"],
    ["Password should be at least 6 characters", "Kies een wachtwoord van minstens 6 tekens"],
    ["Unable to validate email address", "Vul een geldig e-mailadres in"],
    ["Signup requires a valid password", "Kies een wachtwoord van minstens 6 tekens"],
  ];
  for (const [needle, dutch] of known) {
    if (message.includes(needle)) return dutch;
  }
  return message;
}

function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    kind: row.kind === "vast" ? "vast" : "variabel",
    icon: String(row.icon),
    color: String(row.color),
    sortOrder: Number(row.sort_order),
    quick: Boolean(row.quick),
    archived: Boolean(row.archived),
    defaultBudgetCents: Number(row.default_budget_cents),
  };
}

function mapExpense(row: Record<string, unknown>): Expense {
  return {
    id: String(row.id),
    categoryId: String(row.category_id),
    amountCents: Number(row.amount_cents),
    merchant: String(row.merchant ?? ""),
    note: String(row.note ?? ""),
    spentOn: String(row.spent_on).slice(0, 10),
    createdBy: String(row.created_by),
    fixed: Boolean(row.fixed),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapClose(row: Record<string, unknown>): CloseSnapshot {
  const results = Array.isArray(row.results) ? row.results : [];
  return {
    id: String(row.id),
    year: Number(row.year),
    month: Number(row.month),
    closedAt: String(row.closed_at),
    closedBy: String(row.closed_by),
    results: results as CloseSnapshot["results"],
    totalSpentCents: Number(row.total_spent_cents),
    totalBudgetCents: Number(row.total_budget_cents),
    potAddedCents: Number(row.pot_added_cents),
    succeeded: Boolean(row.succeeded),
    weekThuis: Boolean(row.week_thuis),
    ruimOnder: Boolean(row.ruim_onder),
    boodschappenGehaald: Boolean(row.boodschappen_gehaald),
    netjes: Boolean(row.netjes),
    unbookedFixed: Number(row.unbooked_fixed ?? 0),
    emptyVariable: Number(row.empty_variable ?? 0),
    newBadgeIds: Array.isArray(row.new_badge_ids) ? row.new_badge_ids.map(String) : [],
  };
}

async function requireMember(): Promise<{ userId: string; householdId: string }> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Log opnieuw in");
  const profile = await supabase.from("profiles").select("household_id").eq("id", data.user.id).maybeSingle();
  if (profile.error) throw new Error(translate(profile.error.message));
  if (!profile.data?.household_id) throw new Error("Geen huishouden");
  return { userId: data.user.id, householdId: profile.data.household_id };
}

async function loadReady(months: MonthKey[]): Promise<Session> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { kind: "signed-out" };
  const profile = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (profile.error) throw new Error(translate(profile.error.message));
  if (!profile.data?.household_id) return { kind: "needs-household" };
  const householdId = String(profile.data.household_id);

  const [household, members, categories, closes, badges, invites, bundles] = await Promise.all([
    supabase.from("households").select("*").eq("id", householdId).single(),
    supabase.from("profiles").select("*").eq("household_id", householdId),
    supabase.from("categories").select("*").eq("household_id", householdId).order("sort_order"),
    supabase.from("month_closes").select("*").eq("household_id", householdId),
    supabase.from("household_badges").select("*").eq("household_id", householdId),
    supabase.from("invites").select("*").eq("household_id", householdId).is("accepted_by", null).gt("expires_at", new Date().toISOString()),
    Promise.all(months.map((month) => loadMonth(householdId, month))),
  ]);
  for (const result of [household, members, categories, closes, badges, invites]) {
    if (result.error) throw new Error(translate(result.error.message));
  }

  const snapshot: AppSnapshot = {
    me: {
      id: String(profile.data.id),
      displayName: String(profile.data.display_name),
      householdId,
    },
    household: { id: householdId, name: String(household.data?.name ?? "Ons huishouden") },
    members: (members.data ?? []).map((row) => ({
      id: String(row.id),
      displayName: String(row.display_name),
      householdId: String(row.household_id),
    })),
    categories: (categories.data ?? []).map((row) => mapCategory(row)),
    closes: (closes.data ?? []).map((row) => mapClose(row)),
    badges: (badges.data ?? []).map(
      (row): EarnedBadge => ({
        id: String(row.badge_id),
        earnedAt: String(row.earned_at),
        year: row.year == null ? null : Number(row.year),
        month: row.month == null ? null : Number(row.month),
      }),
    ),
    invites: (invites.data ?? []).map((row) => ({
      code: String(row.code),
      expiresAt: String(row.expires_at),
      acceptedBy: null,
    })),
    months: bundles,
  };
  return { kind: "ready", snapshot };
}

async function loadMonth(householdId: string, month: MonthKey) {
  const supabase = getSupabase();
  const start = isoDate(month.year, month.month, 1);
  const end = isoDate(month.year, month.month, daysInMonth(month.year, month.month));
  const [expenses, budgets] = await Promise.all([
    supabase.from("expenses").select("*").eq("household_id", householdId).gte("spent_on", start).lte("spent_on", end),
    supabase.from("budgets").select("*").eq("household_id", householdId).eq("year", month.year).eq("month", month.month),
  ]);
  if (expenses.error) throw new Error(translate(expenses.error.message));
  if (budgets.error) throw new Error(translate(budgets.error.message));
  return {
    year: month.year,
    month: month.month,
    expenses: (expenses.data ?? [])
      .map((row) => mapExpense(row))
      .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt)),
    budgetRows: (budgets.data ?? []).map((row) => ({
      id: String(row.id),
      categoryId: String(row.category_id),
      year: Number(row.year),
      month: Number(row.month),
      amountCents: Number(row.amount_cents),
    })),
  };
}

async function expenseCount(householdId: string): Promise<number> {
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("expenses")
    .select("id", { count: "exact", head: true })
    .eq("household_id", householdId);
  if (error) throw new Error(translate(error.message));
  return count ?? 0;
}

async function persistBadges(householdId: string, closes: CloseSnapshot[], memberCount: number): Promise<string[]> {
  const supabase = getSupabase();
  const existing = await supabase.from("household_badges").select("*").eq("household_id", householdId);
  if (existing.error) throw new Error(translate(existing.error.message));
  const previous: EarnedBadge[] = (existing.data ?? []).map((row) => ({
    id: String(row.badge_id),
    earnedAt: String(row.earned_at),
    year: row.year == null ? null : Number(row.year),
    month: row.month == null ? null : Number(row.month),
  }));
  const before = new Set(previous.map((badge) => badge.id));
  const awards = evaluateBadges({
    closes,
    memberCount,
    expenseCount: await expenseCount(householdId),
  });
  const merged = mergeBadges(previous, awards, new Date().toISOString());
  if (merged.length > 0) {
    const upsert = await supabase.from("household_badges").upsert(
      merged.map((badge) => ({
        household_id: householdId,
        badge_id: badge.id,
        earned_at: badge.earnedAt,
        year: badge.year,
        month: badge.month,
      })),
      { onConflict: "household_id,badge_id" },
    );
    if (upsert.error) throw new Error(translate(upsert.error.message));
  }
  for (const badge of previous) {
    if (!merged.some((item) => item.id === badge.id)) {
      const removed = await supabase.from("household_badges").delete().eq("household_id", householdId).eq("badge_id", badge.id);
      if (removed.error) throw new Error(translate(removed.error.message));
    }
  }
  return awards.filter((award) => !before.has(award.id)).map((award) => award.id);
}

async function recomputeMonth(householdId: string, year: number, month: number, memberCount: number): Promise<void> {
  const supabase = getSupabase();
  const bundle = await loadMonth(householdId, { year, month });
  const categories = await supabase.from("categories").select("*").eq("household_id", householdId);
  if (categories.error) throw new Error(translate(categories.error.message));
  const summary = summarizeMonth({
    categories: (categories.data ?? []).map((row) => mapCategory(row)),
    budgetRows: bundle.budgetRows,
    expenses: bundle.expenses,
    year,
    month,
  });
  const existing = await supabase.from("month_closes").select("*").eq("household_id", householdId).eq("year", year).eq("month", month).maybeSingle();
  if (existing.error) throw new Error(translate(existing.error.message));
  if (existing.data) {
    const updated = await supabase
      .from("month_closes")
      .update({
        total_spent_cents: summary.totalSpentCents,
        total_budget_cents: summary.totalBudgetCents,
        pot_added_cents: summary.potAddedCents,
        succeeded: summary.succeeded,
        week_thuis: summary.weekThuis,
        ruim_onder: summary.ruimOnder,
        boodschappen_gehaald: summary.boodschappenGehaald,
        netjes: summary.netjes,
        unbooked_fixed: summary.unbookedFixed,
        empty_variable: summary.emptyVariable,
        results: summary.results,
      })
      .eq("id", existing.data.id);
    if (updated.error) throw new Error(translate(updated.error.message));
  }
  const closes = await supabase.from("month_closes").select("*").eq("household_id", householdId);
  if (closes.error) throw new Error(translate(closes.error.message));
  await persistBadges(householdId, (closes.data ?? []).map((row) => mapClose(row)), memberCount);
}

async function fetchAllRows(
  table: "expenses" | "budgets" | "month_closes",
  householdId: string,
): Promise<Record<string, unknown>[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("household_id", householdId)
      .range(from, from + pageSize - 1);
    if (error) throw new Error(translate(error.message));
    const page = (data ?? []) as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

async function ready(months: MonthKey[]): Promise<AppSnapshot> {
  const session = await loadReady(months);
  if (session.kind !== "ready") throw new Error("Log opnieuw in");
  return session.snapshot;
}

export const supabaseApi = {
  async restore(months: MonthKey[]): Promise<Session> {
    return loadReady(months);
  },
  async signIn(email: string, password: string, months: MonthKey[]): Promise<Session> {
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(translate(error.message));
    return loadReady(months);
  },
  async signUp(email: string, password: string): Promise<Session> {
    const { data, error } = await getSupabase().auth.signUp({ email: email.trim(), password });
    if (error) throw new Error(translate(error.message));
    if (!data.session) return { kind: "confirm-email" };
    return { kind: "needs-household" };
  },
  async signOut(): Promise<void> {
    const { error } = await getSupabase().auth.signOut();
    if (error) throw new Error(translate(error.message));
  },
  async createHousehold(displayName: string, householdName: string, months: MonthKey[]): Promise<AppSnapshot> {
    const { error } = await getSupabase().rpc("create_household", {
      display_name: displayName,
      household_name: householdName,
    });
    if (error) throw new Error(translate(error.message));
    return ready(months);
  },
  async joinHousehold(code: string, displayName: string, months: MonthKey[]): Promise<AppSnapshot> {
    const { error } = await getSupabase().rpc("join_household", {
      invite_code: code,
      display_name: displayName,
    });
    if (error) throw new Error(translate(error.message));
    return ready(months);
  },
  load: ready,
  async addExpense(input: NewExpense, months: MonthKey[]): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const inserted = await supabase.from("expenses").insert({
      household_id: householdId,
      category_id: input.categoryId,
      amount_cents: input.amountCents,
      merchant: input.merchant.trim(),
      note: input.note.trim(),
      spent_on: input.spentOn,
      fixed: Boolean(input.fixed),
    });
    if (inserted.error) throw new Error(translate(inserted.error.message));
    const [year, month] = input.spentOn.split("-").map(Number);
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    await recomputeMonth(householdId, year, month, members.data?.length ?? 1);
    return ready(months);
  },
  async updateExpense(expenseId: string, patch: ExpensePatch, months: MonthKey[]): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const current = await supabase.from("expenses").select("*").eq("id", expenseId).single();
    if (current.error) throw new Error(translate(current.error.message));
    const updated = await supabase
      .from("expenses")
      .update({
        category_id: patch.categoryId ?? current.data.category_id,
        amount_cents: patch.amountCents ?? current.data.amount_cents,
        merchant: (patch.merchant ?? current.data.merchant).trim(),
        note: (patch.note ?? current.data.note).trim(),
        spent_on: patch.spentOn ?? current.data.spent_on,
      })
      .eq("id", expenseId);
    if (updated.error) throw new Error(translate(updated.error.message));
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    const dates = new Set([String(current.data.spent_on).slice(0, 10), String(patch.spentOn ?? current.data.spent_on).slice(0, 10)]);
    for (const date of dates) {
      const [year, month] = date.split("-").map(Number);
      await recomputeMonth(householdId, year, month, members.data?.length ?? 1);
    }
    return ready(months);
  },
  async deleteExpense(expenseId: string, months: MonthKey[]): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const current = await supabase.from("expenses").select("spent_on").eq("id", expenseId).single();
    if (current.error) throw new Error(translate(current.error.message));
    const removed = await supabase.from("expenses").delete().eq("id", expenseId);
    if (removed.error) throw new Error(translate(removed.error.message));
    const [year, month] = String(current.data.spent_on).slice(0, 10).split("-").map(Number);
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    await recomputeMonth(householdId, year, month, members.data?.length ?? 1);
    return ready(months);
  },
  async setBudget(
    input: { categoryId: string; year: number; month: number; amountCents: number; updateDefault: boolean },
    months: MonthKey[],
  ): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const saved = await supabase.from("budgets").upsert(
      {
        household_id: householdId,
        category_id: input.categoryId,
        year: input.year,
        month: input.month,
        amount_cents: input.amountCents,
      },
      { onConflict: "category_id,year,month" },
    );
    if (saved.error) throw new Error(translate(saved.error.message));
    if (input.updateDefault) {
      const updated = await supabase.from("categories").update({ default_budget_cents: input.amountCents }).eq("id", input.categoryId);
      if (updated.error) throw new Error(translate(updated.error.message));
    }
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    await recomputeMonth(householdId, input.year, input.month, members.data?.length ?? 1);
    return ready(months);
  },
  async addCategory(input: NewCategory, months: MonthKey[]): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const existing = await supabase.from("categories").select("*").eq("household_id", householdId);
    if (existing.error) throw new Error(translate(existing.error.message));
    const mapped = (existing.data ?? []).map((row) => mapCategory(row));
    const name = cleanCategoryName(input.name);
    const kind = assertCategoryKind(input.kind);
    if (!Number.isInteger(input.amountCents) || input.amountCents < 0 || input.amountCents > 10_000_000) {
      throw new Error("Budget klopt niet");
    }
    assertUniqueName(name, mapped);
    const look = nextAppearance(kind, mapped.map((category) => category.icon));
    const inserted = await supabase.from("categories").insert({
      household_id: householdId,
      slug: nextSlug(name, mapped.map((category) => category.slug)),
      name,
      kind,
      icon: look.icon,
      color: look.color,
      sort_order: mapped.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 10,
      quick: kind === "variabel",
      default_budget_cents: input.amountCents,
      archived: false,
    });
    if (inserted.error) throw new Error(translate(inserted.error.message));
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    await recomputeMonth(householdId, input.year, input.month, members.data?.length ?? 1);
    return ready(months);
  },
  async saveCategory(input: CategoryPatch, months: MonthKey[]): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const existing = await supabase.from("categories").select("*").eq("household_id", householdId);
    if (existing.error) throw new Error(translate(existing.error.message));
    const mapped = (existing.data ?? []).map((row) => mapCategory(row));
    const category = mapped.find((item) => item.id === input.categoryId);
    if (!category) throw new Error("Categorie niet gevonden");
    const name = cleanCategoryName(input.name);
    const kind = assertCategoryKind(input.kind);
    assertUniqueName(name, mapped, category.id);
    const updated = await supabase
      .from("categories")
      .update({
        name,
        kind,
        archived: input.archived,
        quick: kind === "variabel" ? true : category.quick,
      })
      .eq("id", input.categoryId);
    if (updated.error) throw new Error(translate(updated.error.message));
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    await recomputeMonth(householdId, input.year, input.month, members.data?.length ?? 1);
    return ready(months);
  },
  async bookFixed(input: { year: number; month: number; categoryId?: string }, months: MonthKey[]): Promise<AppSnapshot> {
    const { userId, householdId } = await requireMember();
    const supabase = getSupabase();
    const bundle = await loadMonth(householdId, input);
    const categories = await supabase.from("categories").select("*").eq("household_id", householdId).eq("kind", "vast");
    if (categories.error) throw new Error(translate(categories.error.message));
    const today = todayISO();
    const prefix = `${input.year}-${String(input.month).padStart(2, "0")}`;
    const spentOn = today.startsWith(prefix) ? today : `${prefix}-01`;
    const rows = (categories.data ?? [])
      .map((row) => mapCategory(row))
      .filter((category) => !input.categoryId || category.id === input.categoryId)
      .filter((category) => !bundle.expenses.some((expense) => expense.categoryId === category.id))
      .map((category) => ({
        household_id: householdId,
        category_id: category.id,
        amount_cents: resolveBudget(category, bundle.budgetRows, input.year, input.month),
        merchant: category.name,
        note: "Vaste last",
        spent_on: spentOn,
        fixed: true,
        created_by: userId,
      }));
    if (rows.length > 0) {
      const inserted = await supabase.from("expenses").insert(rows);
      if (inserted.error) throw new Error(translate(inserted.error.message));
    }
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    await recomputeMonth(householdId, input.year, input.month, members.data?.length ?? 1);
    return ready(months);
  },
  async closeMonth(year: number, month: number, months: MonthKey[]): Promise<AppSnapshot> {
    const { userId, householdId } = await requireMember();
    const supabase = getSupabase();
    const existing = await supabase.from("month_closes").select("id").eq("household_id", householdId).eq("year", year).eq("month", month).maybeSingle();
    if (existing.error) throw new Error(translate(existing.error.message));
    if (existing.data) throw new Error("Deze maand is al afgesloten");
    const bundle = await loadMonth(householdId, { year, month });
    const categories = await supabase.from("categories").select("*").eq("household_id", householdId);
    if (categories.error) throw new Error(translate(categories.error.message));
    const mapped = (categories.data ?? []).map((row) => mapCategory(row));
    const summary = summarizeMonth({
      categories: mapped,
      budgetRows: bundle.budgetRows,
      expenses: bundle.expenses,
      year,
      month,
    });
    const members = await supabase.from("profiles").select("id").eq("household_id", householdId);
    const inserted = await supabase.from("month_closes").insert({
      household_id: householdId,
      year,
      month,
      closed_by: userId,
      total_spent_cents: summary.totalSpentCents,
      total_budget_cents: summary.totalBudgetCents,
      pot_added_cents: summary.potAddedCents,
      succeeded: summary.succeeded,
      week_thuis: summary.weekThuis,
      ruim_onder: summary.ruimOnder,
      boodschappen_gehaald: summary.boodschappenGehaald,
      netjes: summary.netjes,
      unbooked_fixed: summary.unbookedFixed,
      empty_variable: summary.emptyVariable,
      results: summary.results,
      new_badge_ids: [],
    }).select("id").single();
    if (inserted.error) throw new Error(translate(inserted.error.message));
    const closes = await supabase.from("month_closes").select("*").eq("household_id", householdId);
    if (closes.error) throw new Error(translate(closes.error.message));
    const fresh = (closes.data ?? []).map((row) => mapClose(row));
    const newBadgeIds = await persistBadges(householdId, fresh, members.data?.length ?? 1);
    await supabase.from("month_closes").update({ new_badge_ids: newBadgeIds }).eq("id", inserted.data.id);
    return ready(months);
  },
  async createInvite(months: MonthKey[]): Promise<AppSnapshot> {
    const { error } = await getSupabase().rpc("create_invite");
    if (error) throw new Error(translate(error.message));
    return ready(months);
  },
  async updateProfile(displayName: string, months: MonthKey[]): Promise<AppSnapshot> {
    const { userId } = await requireMember();
    const { error } = await getSupabase().from("profiles").update({ display_name: displayName.trim() }).eq("id", userId);
    if (error) throw new Error(translate(error.message));
    return ready(months);
  },
  async exportData(): Promise<ExportSource> {
    const { householdId } = await requireMember();
    const supabase = getSupabase();
    const [household, members, categories, expenses, budgets, closes] = await Promise.all([
      supabase.from("households").select("name").eq("id", householdId).single(),
      supabase.from("profiles").select("id, display_name").eq("household_id", householdId),
      supabase.from("categories").select("*").eq("household_id", householdId),
      fetchAllRows("expenses", householdId),
      fetchAllRows("budgets", householdId),
      fetchAllRows("month_closes", householdId),
    ]);
    if (household.error) throw new Error(translate(household.error.message));
    if (members.error) throw new Error(translate(members.error.message));
    if (categories.error) throw new Error(translate(categories.error.message));
    return {
      exportedAt: new Date().toISOString(),
      householdName: String(household.data?.name ?? "Ons huishouden"),
      members: (members.data ?? []).map((row) => ({ id: String(row.id), name: String(row.display_name) })),
      categories: (categories.data ?? []).map((row) => mapCategory(row)),
      expenses: expenses.map((row) => mapExpense(row)),
      budgetRows: budgets.map((row) => ({
        id: String(row.id),
        categoryId: String(row.category_id),
        year: Number(row.year),
        month: Number(row.month),
        amountCents: Number(row.amount_cents),
      })),
      closes: closes.map((row) => mapClose(row)),
    };
  },
  async updateHousehold(name: string, months: MonthKey[]): Promise<AppSnapshot> {
    const { householdId } = await requireMember();
    const { error } = await getSupabase().from("households").update({ name: name.trim() }).eq("id", householdId);
    if (error) throw new Error(translate(error.message));
    return ready(months);
  },
  subscribe(householdId: string, onChange: () => void): () => void {
    const supabase = getSupabase();
    const channel = supabase.channel(`moneymoment-${householdId}`);
    const tables = ["expenses", "budgets", "categories", "month_closes", "household_badges", "profiles"] as const;
    for (const table of tables) {
      channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `household_id=eq.${householdId}` }, () => onChange());
    }
    channel.on("postgres_changes", { event: "*", schema: "public", table: "households", filter: `id=eq.${householdId}` }, () => onChange());
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
