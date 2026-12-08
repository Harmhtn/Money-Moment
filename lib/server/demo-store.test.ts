import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { currentMonth, todayISO } from "../dates";
import { DEMO_HARM_ID, DEMO_PARTNER_ID } from "../seed";
import * as store from "./demo-store";

process.env.DEMO_STATE_PATH = path.join(mkdtempSync(path.join(tmpdir(), "moneymoment-")), "state.json");

test("demo household lets either partner add, edit and delete", async () => {
  store.__clearDemoCacheForTests();
  const month = currentMonth();
  const months = [month];
  const initial = await store.demoReset(DEMO_HARM_ID, months);
  const nettorama = initial.months[0]?.expenses.find(
    (item) => item.merchant === "Nettorama" && item.amountCents === 2240 && item.spentOn === todayISO(),
  );
  assert.ok(nettorama);
  const boodschappen = initial.categories.find((item) => item.slug === "boodschappen");
  assert.ok(boodschappen);

  const added = await store.demoAddExpense(
    DEMO_PARTNER_ID,
    {
      categoryId: boodschappen.id,
      amountCents: 999,
      merchant: "Albert Heijn",
      note: "",
      spentOn: todayISO(),
    },
    months,
  );
  const created = added.months[0]?.expenses.find((item) => item.merchant === "Albert Heijn");
  assert.ok(created);
  assert.equal(created.createdBy, DEMO_PARTNER_ID);

  const edited = await store.demoUpdateExpense(
    DEMO_HARM_ID,
    created.id,
    { amountCents: -1250, merchant: "Albert Heijn", note: "Teruggave" },
    months,
  );
  assert.equal(edited.months[0]?.expenses.find((item) => item.id === created.id)?.amountCents, -1250);

  const removed = await store.demoDeleteExpense(DEMO_PARTNER_ID, nettorama.id, months);
  assert.equal(
    removed.months[0]?.expenses.some((item) => item.id === nettorama.id),
    false,
  );
});

test("either partner can add, rename and hide a category", async () => {
  store.__clearDemoCacheForTests();
  const months = [{ year: 2026, month: 12 }];
  await store.demoReset(DEMO_HARM_ID, months);
  const added = await store.demoAddCategory(
    DEMO_PARTNER_ID,
    { name: "Huur", kind: "vast", amountCents: 90000, year: 2026, month: 12 },
    months,
  );
  const huur = added.categories.find((category) => category.name === "Huur");
  assert.ok(huur);
  assert.equal(huur.kind, "vast");
  assert.equal(huur.defaultBudgetCents, 90000);
  assert.equal(huur.slug, "huur");

  const renamed = await store.demoSaveCategory(
    DEMO_HARM_ID,
    { categoryId: huur.id, name: "Huur huis", kind: "variabel", archived: false, year: 2026, month: 12 },
    months,
  );
  const next = renamed.categories.find((category) => category.id === huur.id);
  assert.equal(next?.name, "Huur huis");
  assert.equal(next?.kind, "variabel");
  assert.equal(next?.slug, "huur");

  const hidden = await store.demoSaveCategory(
    DEMO_PARTNER_ID,
    { categoryId: huur.id, name: "Huur huis", kind: "variabel", archived: true, year: 2026, month: 12 },
    months,
  );
  assert.equal(hidden.categories.find((category) => category.id === huur.id)?.archived, true);
  await assert.rejects(
    () => store.demoAddCategory(DEMO_HARM_ID, { name: "Boodschappen", kind: "variabel", amountCents: 0, year: 2026, month: 12 }, months),
    /bestaat al/,
  );
});

test("closing a month and then changing an expense recomputes the pot", async () => {
  store.__clearDemoCacheForTests();
  const months = [{ year: 2026, month: 6 }];
  await store.demoReset(DEMO_HARM_ID, months);
  const state = await store.demoState(DEMO_HARM_ID, months);
  const contanten = state.categories.find((item) => item.slug === "contanten");
  assert.ok(contanten);
  await store.demoAddExpense(
    DEMO_HARM_ID,
    { categoryId: contanten.id, amountCents: 500, merchant: "Geldmaat", note: "", spentOn: "2026-06-02" },
    months,
  );
  const closed = await store.demoCloseMonth(DEMO_PARTNER_ID, 2026, 6, months);
  const before = closed.closes.find((item) => item.year === 2026 && item.month === 6);
  assert.ok(before?.succeeded);
  const expense = closed.months[0]?.expenses.find((item) => item.merchant === "Geldmaat" && item.spentOn === "2026-06-02");
  assert.ok(expense);
  const updated = await store.demoUpdateExpense(DEMO_HARM_ID, expense.id, { amountCents: 900000 }, months);
  const after = updated.closes.find((item) => item.year === 2026 && item.month === 6);
  assert.equal(after?.succeeded, false);
  assert.ok((before?.potAddedCents ?? 0) > (after?.potAddedCents ?? 0));
});
