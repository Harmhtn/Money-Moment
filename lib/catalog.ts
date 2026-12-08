import type { BadgeDef, CategoryTemplate } from "@/lib/types";

/**
 * Starting budgets from the household plan (ingang december 2026).
 * Vast € 3.634,82 + variabel € 2.240,00 = € 5.874,82.
 * Abonnementen is the sum of Spotify, Claude, Prime, Google One, Estrid,
 * Boldking and Grok. Belastingen is gemeente + waterschap + motorrijtuigenbelasting.
 */
export const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  { slug: "boodschappen", name: "Boodschappen", kind: "variabel", icon: "ShoppingCart", color: "#34C759", sortOrder: 10, quick: true, defaultBudgetCents: 60000 },
  { slug: "eten", name: "Eten buiten de deur", kind: "variabel", icon: "UtensilsCrossed", color: "#FF9500", sortOrder: 20, quick: true, defaultBudgetCents: 18000 },
  { slug: "vervoer", name: "Vervoer", kind: "variabel", icon: "Car", color: "#007AFF", sortOrder: 30, quick: true, defaultBudgetCents: 20000 },
  { slug: "kleding", name: "Kleding", kind: "variabel", icon: "Shirt", color: "#AF52DE", sortOrder: 40, quick: true, defaultBudgetCents: 15000 },
  { slug: "verzorging", name: "Verzorging en gezondheid", kind: "variabel", icon: "HeartPulse", color: "#FF2D55", sortOrder: 50, quick: true, defaultBudgetCents: 16000 },
  { slug: "huishouden", name: "Huishouden", kind: "variabel", icon: "House", color: "#5AC8FA", sortOrder: 60, quick: true, defaultBudgetCents: 12000 },
  { slug: "cadeaus", name: "Cadeaus", kind: "variabel", icon: "Gift", color: "#FF375F", sortOrder: 70, quick: true, defaultBudgetCents: 3000 },
  { slug: "kinderen", name: "Kinderen", kind: "variabel", icon: "Baby", color: "#64D2FF", sortOrder: 80, quick: true, defaultBudgetCents: 2500 },
  { slug: "overig", name: "Overig", kind: "variabel", icon: "Ellipsis", color: "#8E8E93", sortOrder: 90, quick: true, defaultBudgetCents: 55000 },
  { slug: "vitamientje", name: "Vitamientje", kind: "variabel", icon: "Pill", color: "#30B0C7", sortOrder: 100, quick: false, defaultBudgetCents: 5000 },
  { slug: "vakantie", name: "Vakantie", kind: "variabel", icon: "Palmtree", color: "#5856D6", sortOrder: 110, quick: false, defaultBudgetCents: 8000 },
  { slug: "hobby", name: "Hobby en vrije tijd", kind: "variabel", icon: "Sparkles", color: "#BF5AF2", sortOrder: 120, quick: false, defaultBudgetCents: 2000 },
  { slug: "klussen", name: "Klussen", kind: "variabel", icon: "Hammer", color: "#A2845E", sortOrder: 130, quick: false, defaultBudgetCents: 3000 },
  { slug: "dier", name: "Dier en tuin", kind: "variabel", icon: "Flower2", color: "#34C759", sortOrder: 140, quick: false, defaultBudgetCents: 1500 },
  { slug: "contanten", name: "Contanten", kind: "variabel", icon: "Banknote", color: "#8E8E93", sortOrder: 150, quick: false, defaultBudgetCents: 2000 },
  { slug: "goede-doelen", name: "Goede doelen", kind: "variabel", icon: "HandHeart", color: "#FF6482", sortOrder: 160, quick: false, defaultBudgetCents: 1000 },
  { slug: "hypotheek", name: "Hypotheek", kind: "vast", icon: "Landmark", color: "#007AFF", sortOrder: 200, quick: false, defaultBudgetCents: 135609 },
  { slug: "kinderopvang", name: "Kinderopvang", kind: "vast", icon: "School", color: "#5AC8FA", sortOrder: 210, quick: false, defaultBudgetCents: 107544 },
  { slug: "zorg", name: "Zorgverzekering", kind: "vast", icon: "Cross", color: "#FF2D55", sortOrder: 220, quick: false, defaultBudgetCents: 32240 },
  { slug: "energie", name: "Energie en water", kind: "vast", icon: "Zap", color: "#FF9500", sortOrder: 230, quick: false, defaultBudgetCents: 19700 },
  { slug: "verzekeringen", name: "Verzekeringen", kind: "vast", icon: "Shield", color: "#5856D6", sortOrder: 240, quick: false, defaultBudgetCents: 14317 },
  { slug: "telecom", name: "Telecom", kind: "vast", icon: "Smartphone", color: "#007AFF", sortOrder: 250, quick: false, defaultBudgetCents: 8531 },
  { slug: "abonnementen", name: "Abonnementen", kind: "vast", icon: "Repeat", color: "#AF52DE", sortOrder: 260, quick: false, defaultBudgetCents: 6849 },
  { slug: "sport", name: "Sport", kind: "vast", icon: "Dumbbell", color: "#FF3B30", sortOrder: 270, quick: false, defaultBudgetCents: 10000 },
  { slug: "duo", name: "DUO", kind: "vast", icon: "GraduationCap", color: "#5856D6", sortOrder: 280, quick: false, defaultBudgetCents: 7362 },
  { slug: "belastingen", name: "Belastingen", kind: "vast", icon: "Building2", color: "#8E8E93", sortOrder: 290, quick: false, defaultBudgetCents: 16482 },
  { slug: "kerk", name: "Kerk", kind: "vast", icon: "Church", color: "#A2845E", sortOrder: 300, quick: false, defaultBudgetCents: 2000 },
  { slug: "zakgeld", name: "Zakgeld", kind: "vast", icon: "Coins", color: "#FFCC00", sortOrder: 310, quick: false, defaultBudgetCents: 2000 },
  { slug: "bankkosten", name: "Bankkosten", kind: "vast", icon: "Wallet", color: "#8E8E93", sortOrder: 320, quick: false, defaultBudgetCents: 848 },
];

/** Neutral start for a new household. Amounts are € 0. Existing households are not rebuilt from this list. */
export const STARTER_CATEGORIES: CategoryTemplate[] = [
  { slug: "boodschappen", name: "Boodschappen", kind: "variabel", icon: "ShoppingCart", color: "#34C759", sortOrder: 10, quick: true, defaultBudgetCents: 0 },
  { slug: "eten", name: "Eten buiten de deur", kind: "variabel", icon: "UtensilsCrossed", color: "#FF9500", sortOrder: 20, quick: true, defaultBudgetCents: 0 },
  { slug: "vervoer", name: "Vervoer", kind: "variabel", icon: "Car", color: "#007AFF", sortOrder: 30, quick: true, defaultBudgetCents: 0 },
  { slug: "kleding", name: "Kleding", kind: "variabel", icon: "Shirt", color: "#AF52DE", sortOrder: 40, quick: true, defaultBudgetCents: 0 },
  { slug: "verzorging", name: "Verzorging", kind: "variabel", icon: "HeartPulse", color: "#FF2D55", sortOrder: 50, quick: true, defaultBudgetCents: 0 },
  { slug: "huishouden", name: "Huishouden", kind: "variabel", icon: "House", color: "#5AC8FA", sortOrder: 60, quick: true, defaultBudgetCents: 0 },
  { slug: "cadeaus", name: "Cadeaus", kind: "variabel", icon: "Gift", color: "#FF375F", sortOrder: 70, quick: true, defaultBudgetCents: 0 },
  { slug: "overig", name: "Overig", kind: "variabel", icon: "Ellipsis", color: "#8E8E93", sortOrder: 80, quick: true, defaultBudgetCents: 0 },
  { slug: "wonen", name: "Huur of hypotheek", kind: "vast", icon: "Landmark", color: "#007AFF", sortOrder: 200, quick: false, defaultBudgetCents: 0 },
  { slug: "energie", name: "Energie", kind: "vast", icon: "Zap", color: "#FF9500", sortOrder: 210, quick: false, defaultBudgetCents: 0 },
  { slug: "zorg", name: "Zorgverzekering", kind: "vast", icon: "Cross", color: "#FF2D55", sortOrder: 220, quick: false, defaultBudgetCents: 0 },
  { slug: "verzekeringen", name: "Verzekeringen", kind: "vast", icon: "Shield", color: "#5856D6", sortOrder: 230, quick: false, defaultBudgetCents: 0 },
  { slug: "telecom", name: "Telecom", kind: "vast", icon: "Smartphone", color: "#007AFF", sortOrder: 240, quick: false, defaultBudgetCents: 0 },
  { slug: "abonnementen", name: "Abonnementen", kind: "vast", icon: "Repeat", color: "#AF52DE", sortOrder: 250, quick: false, defaultBudgetCents: 0 },
];

export const BADGES: BadgeDef[] = [
  {
    id: "eerste-boeking",
    name: "Eerste boeking",
    description: "Jullie hebben de eerste uitgave samen vastgelegd.",
  },
  {
    id: "samen",
    name: "Samen",
    description: "Jullie zijn allebei lid van het huishouden.",
  },
  {
    id: "eerste-maand",
    name: "Eerste maand gelukt",
    description: "Een afgesloten maand waarin de uitgaven binnen het totaalbudget bleven.",
  },
  {
    id: "reeks-3",
    name: "Drie op een rij",
    description: "Drie opeenvolgende maanden gelukt, zonder gat ertussen.",
  },
  {
    id: "reeks-6",
    name: "Half jaar",
    description: "Zes opeenvolgende maanden gelukt.",
  },
  {
    id: "reeks-12",
    name: "Een jaar lang",
    description: "Twaalf opeenvolgende maanden gelukt.",
  },
  {
    id: "ruim-onder",
    name: "Ruim onder budget",
    description: "In een afgesloten maand bleef een categorie met minstens € 50 budget op de helft of lager, terwijl er wel iets geboekt was.",
  },
  {
    id: "boodschappen-gehaald",
    name: "Boodschappen gehaald",
    description: "In een afgesloten maand bleven de boodschappen binnen het budget.",
  },
  {
    id: "week-thuis",
    name: "Week zonder uit eten",
    description: "In een afgesloten maand zaten zeven dagen achter elkaar zonder uitgave bij eten buiten de deur.",
  },
  {
    id: "netjes",
    name: "Netjes bijgehouden",
    description: "In een afgesloten maand staan uitgaven in minstens drie variabele categorieën.",
  },
  {
    id: "pot-100",
    name: "Spaarpot € 100",
    description: "De spaarpot is op een maandafsluiting op € 100 of meer uitgekomen.",
  },
  {
    id: "pot-500",
    name: "Spaarpot € 500",
    description: "De spaarpot is op een maandafsluiting op € 500 of meer uitgekomen.",
  },
];

export function badgeById(id: string): BadgeDef | undefined {
  return BADGES.find((badge) => badge.id === id);
}
