export type DataMode = "demo" | "supabase" | "unconfigured";

export function dataMode(): DataMode {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (url && key) return "supabase";
  if (process.env.NODE_ENV === "development") return "demo";
  return "unconfigured";
}
