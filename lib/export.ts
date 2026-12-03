import type { BudgetRow, Category, CloseSnapshot, Expense } from "@/lib/types";

export type ExportSource = {
  exportedAt: string;
  householdName: string;
  members: { id: string; name: string }[];
  categories: Category[];
  expenses: Expense[];
  budgetRows: BudgetRow[];
  closes: CloseSnapshot[];
};

function euro(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

function memberName(source: ExportSource, id: string): string {
  return source.members.find((member) => member.id === id)?.name ?? "Onbekend";
}

function categoryName(source: ExportSource, id: string): string {
  return source.categories.find((category) => category.id === id)?.name ?? "Onbekend";
}

export function buildExport(source: ExportSource): Record<string, unknown> {
  const categories = [...source.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const expenses = [...source.expenses].sort(
    (a, b) => a.spentOn.localeCompare(b.spentOn) || a.createdAt.localeCompare(b.createdAt),
  );
  const overrides = [...source.budgetRows].sort(
    (a, b) => a.year - b.year || a.month - b.month || categoryName(source, a.categoryId).localeCompare(categoryName(source, b.categoryId)),
  );
  const closes = [...source.closes].sort((a, b) => a.year - b.year || a.month - b.month);

  return {
    app: "MoneyMoment",
    versie: 1,
    geexporteerdOp: source.exportedAt,
    huishouden: source.householdName,
    uitleg:
      "Dit is een export van MoneyMoment. Bedragen zijn in euro. Een negatief bedrag is een teruggave. Een vaste last wordt niet geboekt: het standaardbudget telt elke maand vanzelf, tenzij er een afwijking voor die maand staat. Ontbreekt een afwijking, dan geldt het standaardbudget.",
    leden: source.members.map((member) => member.name),
    categorieen: categories.map((category) => ({
      naam: category.name,
      soort: category.kind,
      standaardBudgetEuro: euro(category.defaultBudgetCents),
    })),
    budgetAfwijkingen: overrides.map((row) => ({
      jaar: row.year,
      maand: row.month,
      categorie: categoryName(source, row.categoryId),
      budgetEuro: euro(row.amountCents),
    })),
    boekingen: expenses.map((expense) => ({
      datum: expense.spentOn,
      categorie: categoryName(source, expense.categoryId),
      winkel: expense.merchant,
      notitie: expense.note,
      bedragEuro: euro(expense.amountCents),
      door: memberName(source, expense.createdBy),
    })),
    afsluitingen: closes.map((close) => ({
      jaar: close.year,
      maand: close.month,
      afgeslotenOp: close.closedAt,
      door: memberName(source, close.closedBy),
      gelukt: close.succeeded,
      uitgegevenEuro: euro(close.totalSpentCents),
      budgetEuro: euro(close.totalBudgetCents),
      naarSpaarpotEuro: euro(close.potAddedCents),
    })),
  };
}

export function exportFilename(date: string): string {
  return `moneymoment-${date}.json`;
}
