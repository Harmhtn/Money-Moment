/** Parse a Dutch amount. "22,40", "22.40" and "22,4" become cents. */
export function parseEuroToCents(input: string): number | null {
  let raw = input.trim().replace(/\s/g, "").replace(/€/g, "").replace(/−/g, "-");
  if (!raw || raw === "-" || raw === "," || raw === ".") return null;
  const negative = raw.startsWith("-");
  if (negative) raw = raw.slice(1);
  if (!/^\d{1,7}([.,]\d{0,2})?$/.test(raw)) return null;
  const [euros, fraction = ""] = raw.split(/[.,]/);
  const cents = Number(euros) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}

export function formatEuro(cents: number): string {
  const sign = cents < 0 ? "−" : "";
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  const grouped = euros.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}€ ${grouped},${fraction}`;
}

export function formatEuroInput(cents: number): string {
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  return `${euros},${fraction}`;
}
