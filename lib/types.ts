export type CategoryKind = "variabel" | "vast";

export type CategoryTemplate = {
  slug: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  sortOrder: number;
  quick: boolean;
  defaultBudgetCents: number;
};

export type Category = CategoryTemplate & {
  id: string;
  archived: boolean;
};

export type Profile = {
  id: string;
  displayName: string;
  householdId: string | null;
};

export type Household = {
  id: string;
  name: string;
};

export type BudgetRow = {
  id: string;
  categoryId: string;
  year: number;
  month: number;
  amountCents: number;
};

export type Expense = {
  id: string;
  categoryId: string;
  amountCents: number;
  merchant: string;
  note: string;
  spentOn: string;
  createdBy: string;
  fixed: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CategoryResult = {
  categoryId: string;
  slug: string;
  name: string;
  kind: CategoryKind;
  spentCents: number;
  budgetCents: number;
  potCents: number;
  included: boolean;
};

export type MonthSummary = {
  year: number;
  month: number;
  results: CategoryResult[];
  totalSpentCents: number;
  totalBudgetCents: number;
  potAddedCents: number;
  succeeded: boolean;
  weekThuis: boolean;
  ruimOnder: boolean;
  boodschappenGehaald: boolean;
  netjes: boolean;
  unbookedFixed: number;
  emptyVariable: number;
};

export type CloseSnapshot = MonthSummary & {
  id: string;
  closedAt: string;
  closedBy: string;
  newBadgeIds: string[];
};

export type EarnedBadge = {
  id: string;
  earnedAt: string;
  year: number | null;
  month: number | null;
};

export type Invite = {
  code: string;
  expiresAt: string;
  acceptedBy: string | null;
};

export type MonthKey = { year: number; month: number };

export type MonthBundle = {
  year: number;
  month: number;
  expenses: Expense[];
  budgetRows: BudgetRow[];
};

export type AppSnapshot = {
  me: Profile;
  household: Household;
  members: Profile[];
  categories: Category[];
  closes: CloseSnapshot[];
  badges: EarnedBadge[];
  invites: Invite[];
  months: MonthBundle[];
};

export type NewExpense = {
  categoryId: string;
  amountCents: number;
  merchant: string;
  note: string;
  spentOn: string;
  fixed?: boolean;
};

export type ExpensePatch = Partial<
  Pick<NewExpense, "categoryId" | "amountCents" | "merchant" | "note" | "spentOn">
>;

export type NewCategory = {
  name: string;
  kind: CategoryKind;
  amountCents: number;
  year: number;
  month: number;
};

export type CategoryPatch = {
  categoryId: string;
  name: string;
  kind: CategoryKind;
  archived: boolean;
  year: number;
  month: number;
};

export type BadgeDef = {
  id: string;
  name: string;
  description: string;
};
