import type { Category, CategoryKind } from "@/lib/types";

const VARIABEL_ICONS = ["ShoppingCart", "UtensilsCrossed", "Car", "Shirt", "HeartPulse", "House", "Gift", "Baby", "Pill", "Palmtree", "Sparkles", "Hammer", "Flower2", "Banknote", "HandHeart", "Ellipsis"];
const VAST_ICONS = ["Landmark", "School", "Cross", "Zap", "Shield", "Smartphone", "Repeat", "Dumbbell", "GraduationCap", "Building2", "Church", "Coins", "Wallet"];
const COLORS = ["#34C759", "#FF9500", "#007AFF", "#AF52DE", "#FF2D55", "#5AC8FA", "#FF375F", "#5856D6", "#30B0C7", "#A2845E", "#FFCC00", "#8E8E93"];

export function cleanCategoryName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 1 || clean.length > 40) throw new Error("Vul een naam in van hoogstens 40 tekens");
  return clean;
}

export function assertCategoryKind(kind: string): CategoryKind {
  if (kind !== "variabel" && kind !== "vast") throw new Error("Kies variabel of vast");
  return kind;
}

export function slugBase(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return base || "categorie";
}

export function nextSlug(name: string, taken: Iterable<string>): string {
  const base = slugBase(name);
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let index = 2; index < 100; index += 1) {
    const candidate = `${base}-${index}`.slice(0, 40);
    if (!used.has(candidate)) return candidate;
  }
  throw new Error("Deze naam is al te vaak gebruikt");
}

export function assertUniqueName(name: string, categories: Pick<Category, "id" | "name" | "archived">[], exceptId?: string): void {
  const clash = categories.find(
    (category) => category.id !== exceptId && category.name.toLocaleLowerCase("nl") === name.toLocaleLowerCase("nl"),
  );
  if (!clash) return;
  if (clash.archived) throw new Error("Die categorie staat bij verborgen. Zet hem terug.");
  throw new Error("Die categorie bestaat al");
}

export function nextAppearance(kind: CategoryKind, usedIcons: Iterable<string>): { icon: string; color: string } {
  const icons = kind === "vast" ? VAST_ICONS : VARIABEL_ICONS;
  const used = new Set(usedIcons);
  const icon = icons.find((item) => !used.has(item)) ?? "Ellipsis";
  return { icon, color: COLORS[used.size % COLORS.length] ?? COLORS[0] };
}
