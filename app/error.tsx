"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-5">
      <h1 className="text-3xl font-bold">Er ging iets mis</h1>
      <p className="text-muted-foreground">De pagina kon niet geladen worden. Probeer het opnieuw.</p>
      <Button className="h-12 text-base" onClick={reset}>
        Opnieuw
      </Button>
    </main>
  );
}
