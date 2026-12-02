import { CATEGORY_TEMPLATES } from "@/lib/catalog";
import { addMonths, currentMonth, isoDate, todayISO } from "@/lib/dates";
import { evaluateBadges, mergeBadges, summarizeMonth } from "@/lib/gamification";
import type { BudgetRow, Category, CloseSnapshot, Expense, Profile } from "@/lib/types";

export const DEMO_HOUSEHOLD_ID = "hh-demo";
export const DEMO_HARM_ID = "user-harm";
export const DEMO_PARTNER_ID = "user-partner";

type SeedExpense = {
  slug: string;
  amountCents: number;
  merchant: string;
  day: number;
  by: string;
  fixed?: boolean;
  note?: string;
};

const PREV2: SeedExpense[] = [
  { slug: "boodschappen", amountCents: 2240, merchant: "Nettorama", day: 2, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 3115, merchant: "Nettorama", day: 4, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 1890, merchant: "Jumbo", day: 7, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 6340, merchant: "ALDI", day: 9, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 1420, merchant: "Slagerij Cretier", day: 11, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 4860, merchant: "Nettorama", day: 14, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 3620, merchant: "Jumbo", day: 18, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 4115, merchant: "Nettorama", day: 21, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 2840, merchant: "Jumbo", day: 24, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 1675, merchant: "Poelier", day: 26, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 16575, merchant: "Albert Heijn", day: 28, by: DEMO_HARM_ID },
  { slug: "kleding", amountCents: 1695, merchant: "Zeeman", day: 6, by: DEMO_PARTNER_ID },
  { slug: "kleding", amountCents: 2250, merchant: "Vinted", day: 19, by: DEMO_HARM_ID },
  { slug: "eten", amountCents: 1250, merchant: "Cafetaria De Bult", day: 2, by: DEMO_HARM_ID },
  { slug: "eten", amountCents: 680, merchant: "Bakkerij", day: 4, by: DEMO_PARTNER_ID },
  { slug: "vervoer", amountCents: 6840, merchant: "Tankstation", day: 8, by: DEMO_HARM_ID },
  { slug: "vervoer", amountCents: 6110, merchant: "Tankstation", day: 22, by: DEMO_PARTNER_ID },
  { slug: "verzorging", amountCents: 2460, merchant: "Kruidvat", day: 5, by: DEMO_PARTNER_ID },
  { slug: "verzorging", amountCents: 1835, merchant: "Etos", day: 16, by: DEMO_HARM_ID },
  { slug: "huishouden", amountCents: 2140, merchant: "Action", day: 12, by: DEMO_PARTNER_ID },
  { slug: "cadeaus", amountCents: 1250, merchant: "HEMA", day: 15, by: DEMO_HARM_ID },
  { slug: "kinderen", amountCents: 995, merchant: "Zeeman", day: 10, by: DEMO_PARTNER_ID },
  { slug: "vitamientje", amountCents: 3990, merchant: "Vitamientje.nl", day: 3, by: DEMO_HARM_ID },
  { slug: "overig", amountCents: 8900, merchant: "Coolblue", day: 13, by: DEMO_HARM_ID },
  { slug: "overig", amountCents: 3650, merchant: "Bol.com", day: 20, by: DEMO_PARTNER_ID },
  { slug: "overig", amountCents: 22000, merchant: "IKEA", day: 23, by: DEMO_HARM_ID },
  { slug: "vakantie", amountCents: 6500, merchant: "NS", day: 6, by: DEMO_PARTNER_ID },
  { slug: "hobby", amountCents: 1500, merchant: "Boekhandel", day: 8, by: DEMO_HARM_ID },
  { slug: "klussen", amountCents: 2200, merchant: "Gamma", day: 11, by: DEMO_PARTNER_ID },
  { slug: "dier", amountCents: 1000, merchant: "Intratuin", day: 13, by: DEMO_HARM_ID },
  { slug: "contanten", amountCents: 1000, merchant: "Geldmaat", day: 15, by: DEMO_PARTNER_ID },
  { slug: "goede-doelen", amountCents: 600, merchant: "Collecte", day: 20, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: -320, merchant: "Lidl", day: 17, by: DEMO_HARM_ID, note: "Teruggave" },
];

const PREV1: SeedExpense[] = [
  { slug: "boodschappen", amountCents: 2240, merchant: "Nettorama", day: 1, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 4560, merchant: "Jumbo", day: 6, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 3890, merchant: "ALDI", day: 14, by: DEMO_HARM_ID },
  { slug: "boodschappen", amountCents: 5120, merchant: "Nettorama", day: 22, by: DEMO_PARTNER_ID },
  { slug: "boodschappen", amountCents: 4180, merchant: "Albert Heijn", day: 27, by: DEMO_HARM_ID },
  { slug: "kleding", amountCents: 2495, merchant: "Zeeman", day: 9, by: DEMO_PARTNER_ID },
  { slug: "eten", amountCents: 1850, merchant: "Cafetaria De Bult", day: 3, by: DEMO_HARM_ID },
  { slug: "eten", amountCents: 2450, merchant: "Kwalitaria De Bolder", day: 18, by: DEMO_PARTNER_ID },
  { slug: "vervoer", amountCents: 5920, merchant: "Tankstation", day: 11, by: DEMO_HARM_ID },
  { slug: "vervoer", amountCents: 6140, merchant: "Tankstation", day: 25, by: DEMO_PARTNER_ID },
  { slug: "verzorging", amountCents: 3210, merchant: "Kruidvat", day: 8, by: DEMO_PARTNER_ID },
  { slug: "huishouden", amountCents: 4560, merchant: "Action", day: 16, by: DEMO_HARM_ID },
  { slug: "cadeaus", amountCents: 1500, merchant: "Primark", day: 12, by: DEMO_PARTNER_ID },
  { slug: "kinderen", amountCents: 1295, merchant: "Intertoys", day: 19, by: DEMO_HARM_ID },
  { slug: "overig", amountCents: 4200, merchant: "Bol.com", day: 7, by: DEMO_PARTNER_ID },
  { slug: "overig", amountCents: 18600, merchant: "IKEA", day: 21, by: DEMO_HARM_ID },
  { slug: "vitamientje", amountCents: 4290, merchant: "Vitamientje.nl", day: 4, by: DEMO_PARTNER_ID },
  { slug: "vakantie", amountCents: 3900, merchant: "NS", day: 10, by: DEMO_HARM_ID },
  { slug: "hobby", amountCents: 899, merchant: "Boekhandel", day: 13, by: DEMO_PARTNER_ID },
  { slug: "klussen", amountCents: 1750, merchant: "Gamma", day: 17, by: DEMO_HARM_ID },
  { slug: "dier", amountCents: 799, merchant: "Intratuin", day: 20, by: DEMO_PARTNER_ID },
  { slug: "contanten", amountCents: 500, merchant: "Geldmaat", day: 24, by: DEMO_HARM_ID },
  { slug: "goede-doelen", amountCents: 500, merchant: "Collecte", day: 26, by: DEMO_PARTNER_ID },
];

export type DemoState = {
  household: { id: string; name: string };
  profiles: Profile[];
  categories: Category[];
  budgetRows: BudgetRow[];
  expenses: Expense[];
  closes: CloseSnapshot[];
  badges: ReturnType<typeof mergeBadges>;
  invites: { code: string; expiresAt: string; createdBy: string; acceptedBy: string | null }[];
};

function categories(): Category[] {
  return CATEGORY_TEMPLATES.map((template) => ({
    ...template,
    id: `cat-${template.slug}`,
    archived: false,
  }));
}

function expenseFrom(seed: SeedExpense, year: number, month: number, index: number, categoriesBySlug: Map<string, Category>): Expense {
  const category = categoriesBySlug.get(seed.slug);
  if (!category) throw new Error(`Onbekende categorie ${seed.slug}`);
  const stamp = new Date(Date.UTC(year, month - 1, seed.day, 8, index)).toISOString();
  return {
    id: `exp-${year}-${month}-${index}-${seed.slug}`,
    categoryId: category.id,
    amountCents: seed.amountCents,
    merchant: seed.merchant,
    note: seed.note ?? "",
    spentOn: isoDate(year, month, seed.day),
    createdBy: seed.by,
    fixed: Boolean(seed.fixed),
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function bookFixed(year: number, month: number, cats: Category[]): Expense[] {
  return cats
    .filter((category) => category.kind === "vast")
    .map((category, offset) => {
      const stamp = new Date(Date.UTC(year, month - 1, 1, 6, offset)).toISOString();
      return {
        id: `exp-fixed-${year}-${month}-${category.slug}`,
        categoryId: category.id,
        amountCents: category.defaultBudgetCents,
        merchant: category.name,
        note: "Vaste last",
        spentOn: isoDate(year, month, 1),
        createdBy: offset % 2 === 0 ? DEMO_HARM_ID : DEMO_PARTNER_ID,
        fixed: true,
        createdAt: stamp,
        updatedAt: stamp,
      };
    });
}

function closeMonth(
  state: Pick<DemoState, "categories" | "budgetRows" | "expenses" | "closes" | "badges" | "profiles">,
  year: number,
  month: number,
  closedBy: string,
  when: string,
): void {
  const summary = summarizeMonth({
    categories: state.categories,
    budgetRows: state.budgetRows,
    expenses: state.expenses,
    year,
    month,
  });
  const before = new Set(state.badges.map((badge) => badge.id));
  const snapshot: CloseSnapshot = {
    ...summary,
    id: `close-${year}-${month}`,
    closedAt: when,
    closedBy,
    newBadgeIds: [],
  };
  state.closes.push(snapshot);
  const awards = evaluateBadges({
    closes: state.closes,
    memberCount: state.profiles.length,
    expenseCount: state.expenses.length,
  });
  snapshot.newBadgeIds = awards.map((award) => award.id).filter((id) => !before.has(id));
  state.badges = mergeBadges(state.badges, awards, when);
}

export function buildDemoState(now = new Date()): DemoState {
  const current = currentMonth(now);
  const previous = addMonths(current.year, current.month, -1);
  const older = addMonths(current.year, current.month, -2);
  const cats = categories();
  const bySlug = new Map(cats.map((category) => [category.slug, category]));
  const profiles: Profile[] = [
    { id: DEMO_HARM_ID, displayName: "Harm", householdId: DEMO_HOUSEHOLD_ID },
    { id: DEMO_PARTNER_ID, displayName: "Partner", householdId: DEMO_HOUSEHOLD_ID },
  ];
  const expenses = [
    ...PREV2.map((item, index) => expenseFrom(item, older.year, older.month, index, bySlug)),
    ...bookFixed(older.year, older.month, cats),
    ...PREV1.map((item, index) => expenseFrom(item, previous.year, previous.month, index, bySlug)),
    ...bookFixed(previous.year, previous.month, cats),
    expenseFrom(
      { slug: "boodschappen", amountCents: 2240, merchant: "Nettorama", day: Number(todayISO(now).slice(8, 10)), by: DEMO_HARM_ID },
      current.year,
      current.month,
      1,
      bySlug,
    ),
    expenseFrom(
      {
        slug: "boodschappen",
        amountCents: 1865,
        merchant: "Jumbo",
        day: Math.max(1, Number(todayISO(now).slice(8, 10)) - 1),
        by: DEMO_PARTNER_ID,
      },
      current.year,
      current.month,
      2,
      bySlug,
    ),
    expenseFrom(
      { slug: "eten", amountCents: 1450, merchant: "Cafetaria De Bult", day: Number(todayISO(now).slice(8, 10)), by: DEMO_HARM_ID },
      current.year,
      current.month,
      3,
      bySlug,
    ),
    expenseFrom(
      { slug: "boodschappen", amountCents: -415, merchant: "Lidl", day: Number(todayISO(now).slice(8, 10)), by: DEMO_PARTNER_ID, note: "Teruggave" },
      current.year,
      current.month,
      4,
      bySlug,
    ),
    expenseFrom(
      { slug: "vervoer", amountCents: 5980, merchant: "Tankstation", day: Math.max(1, Number(todayISO(now).slice(8, 10)) - 1), by: DEMO_HARM_ID },
      current.year,
      current.month,
      5,
      bySlug,
    ),
  ];

  const state: DemoState = {
    household: { id: DEMO_HOUSEHOLD_ID, name: "Ons huishouden" },
    profiles,
    categories: cats,
    budgetRows: [],
    expenses,
    closes: [],
    badges: [],
    invites: [],
  };
  closeMonth(state, older.year, older.month, DEMO_HARM_ID, new Date(Date.UTC(older.year, older.month, 1, 10)).toISOString());
  closeMonth(state, previous.year, previous.month, DEMO_PARTNER_ID, new Date(Date.UTC(previous.year, previous.month, 1, 10)).toISOString());
  return state;
}
