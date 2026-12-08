"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

const STORAGE_KEY = "moneymoment.hints";
const RESET_EVENT = "moneymoment-hints-reset";

function readSeen(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function resetPageHints(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(RESET_EVENT));
}

export function PageHint({ id, children }: { id: string; children: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sync = () => setVisible(!readSeen().includes(id));
    sync();
    window.addEventListener(RESET_EVENT, sync);
    return () => window.removeEventListener(RESET_EVENT, sync);
  }, [id]);

  if (!visible) return null;

  function dismiss() {
    const seen = readSeen();
    if (!seen.includes(id)) window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen, id]));
    setVisible(false);
  }

  return (
    <section className="grid min-w-0 gap-3 rounded-2xl bg-card p-4" aria-label="Uitleg">
      <p className="text-sm leading-5">{children}</p>
      <Button type="button" variant="secondary" className="h-11 w-full whitespace-normal" onClick={dismiss}>
        Begrepen
      </Button>
    </section>
  );
}
