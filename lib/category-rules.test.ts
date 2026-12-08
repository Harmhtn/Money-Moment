import assert from "node:assert/strict";
import test from "node:test";
import { STARTER_CATEGORIES } from "./catalog";
import { assertUniqueName, nextSlug, slugBase } from "./category-rules";

test("a new household starts at zero with a neutral list", () => {
  assert.equal(STARTER_CATEGORIES.reduce((sum, category) => sum + category.defaultBudgetCents, 0), 0);
  assert.equal(STARTER_CATEGORIES.some((category) => category.slug === "kinderopvang"), false);
  assert.equal(STARTER_CATEGORIES.some((category) => category.slug === "boodschappen"), true);
  assert.equal(STARTER_CATEGORIES.some((category) => category.slug === "eten"), true);
});

test("category names become stable slugs and stay unique", () => {
  assert.equal(slugBase("Huur of hypotheek"), "huur-of-hypotheek");
  assert.equal(nextSlug("Huur", ["huur"]), "huur-2");
  assert.throws(() => assertUniqueName("Boodschappen", [{ id: "1", name: "boodschappen", archived: false }]), /bestaat al/);
  assert.throws(() => assertUniqueName("Kerk", [{ id: "1", name: "Kerk", archived: true }]), /verborgen/);
});
