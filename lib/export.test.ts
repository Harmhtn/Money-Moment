import assert from "node:assert/strict";
import test from "node:test";
import { buildExport } from "./export";
import type { ExportSource } from "./export";

const source: ExportSource = {
  exportedAt: "2026-12-03T18:00:00.000Z",
  householdName: "Ons huishouden",
  members: [{ id: "harm", name: "Harm" }],
  categories: [
    {
      id: "cat-boodschappen",
      slug: "boodschappen",
      name: "Boodschappen",
      kind: "variabel",
      icon: "ShoppingCart",
      color: "#34C759",
      sortOrder: 10,
      quick: true,
      archived: false,
      defaultBudgetCents: 60000,
    },
  ],
  expenses: [
    {
      id: "e1",
      categoryId: "cat-boodschappen",
      amountCents: 2240,
      merchant: "Nettorama",
      note: "Weekboodschappen",
      spentOn: "2026-12-02",
      createdBy: "harm",
      fixed: false,
      createdAt: "2026-12-02T10:00:00.000Z",
      updatedAt: "2026-12-02T10:00:00.000Z",
    },
  ],
  budgetRows: [
    { id: "b1", categoryId: "cat-boodschappen", year: 2026, month: 12, amountCents: 55000 },
  ],
  closes: [],
};

test("export uses euros, names and the note", () => {
  const file = buildExport(source);
  const bookings = file.boekingen as { bedragEuro: number; winkel: string; notitie: string; door: string }[];
  assert.equal(bookings[0]?.bedragEuro, 22.4);
  assert.equal(bookings[0]?.winkel, "Nettorama");
  assert.equal(bookings[0]?.notitie, "Weekboodschappen");
  assert.equal(bookings[0]?.door, "Harm");
  const categories = file.categorieen as { standaardBudgetEuro: number }[];
  assert.equal(categories[0]?.standaardBudgetEuro, 600);
  const overrides = file.budgetAfwijkingen as { budgetEuro: number; maand: number }[];
  assert.equal(overrides[0]?.budgetEuro, 550);
  assert.equal(overrides[0]?.maand, 12);
});
