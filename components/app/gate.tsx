"use client";

import { useHousehold } from "@/components/app/provider";
import { Spinner } from "@/components/app/widgets";
import { Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEMO_HARM_ID, DEMO_PARTNER_ID } from "@/lib/seed";
import { APP_VERSION } from "@/lib/version";
import { useState } from "react";

export function AppFrame({ children }: { children: React.ReactNode }) {
  const app = useHousehold();
  if (app.status === "loading") return <Spinner />;
  if (app.status !== "ready") return <Access />;
  return <Shell>{children}</Shell>;
}

function Access() {
  const app = useHousehold();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [household, setHousehold] = useState("Ons huishouden");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setLocalError(null);
    try {
      await work();
    } catch (caught) {
      setLocalError(caught instanceof Error ? caught.message : "Er ging iets mis");
    } finally {
      setBusy(false);
    }
  }

  if (app.status === "unconfigured") {
    return (
      <AccessShell title="MoneyMoment is nog niet gekoppeld">
        <p className="text-[15px] leading-6 text-muted-foreground">
          De site staat online, maar Supabase is nog niet ingevuld. Volg de stappen in de README: maak een gratis project, draai de SQL, en zet de twee omgevingsvariabelen bij Vercel.
        </p>
      </AccessShell>
    );
  }

  if (app.status === "error") {
    return (
      <AccessShell title="Laden mislukt">
        <p className="text-[15px] text-muted-foreground">{app.error ?? "Er ging iets mis."}</p>
        <Button className="h-12 w-full text-base" onClick={() => window.location.reload()}>
          Opnieuw
        </Button>
      </AccessShell>
    );
  }

  if (app.status === "confirm-email") {
    return (
      <AccessShell title="Kijk in je mail">
        <p className="text-[15px] leading-6 text-muted-foreground">
          Supabase heeft een bevestiging gestuurd. Open die mail, en log daarna hier in. In de README staat hoe je die bevestiging uit zet, dan zijn jullie sneller klaar.
        </p>
        <Button className="h-12 w-full text-base" onClick={() => window.location.reload()}>
          Ik heb bevestigd
        </Button>
      </AccessShell>
    );
  }

  if (app.status === "needs-household") {
    return (
      <AccessShell title="Jullie huishouden">
        <label className="block text-[13px] text-muted-foreground" htmlFor="naam">
          Jouw naam
        </label>
        <Input id="naam" value={name} onChange={(event) => setName(event.target.value)} className="h-12 text-base md:text-base" autoComplete="name" />
        <label className="mt-4 block text-[13px] text-muted-foreground" htmlFor="hh">
          Naam van het huishouden
        </label>
        <Input id="hh" value={household} onChange={(event) => setHousehold(event.target.value)} className="h-12 text-base md:text-base" />
        <Button className="mt-4 h-12 w-full text-base" disabled={busy || name.trim().length < 1} onClick={() => run(() => app.createHousehold(name, household))}>
          Huishouden starten
        </Button>
        <div className="my-5 h-px bg-border" />
        <label className="block text-[13px] text-muted-foreground" htmlFor="code">
          Of vul de code van je partner in
        </label>
        <Input
          id="code"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          className="h-12 text-center font-mono text-lg tracking-[0.3em] md:text-lg"
          autoCapitalize="characters"
          maxLength={6}
        />
        <Button
          variant="secondary"
          className="mt-3 h-12 w-full text-base"
          disabled={busy || code.trim().length < 4 || name.trim().length < 1}
          onClick={() => run(() => app.joinHousehold(code, name))}
        >
          Deelnemen
        </Button>
        {localError ? <p className="text-sm text-[#FF3B30]">{localError}</p> : null}
      </AccessShell>
    );
  }

  return (
    <AccessShell title="MoneyMoment">
      <p className="text-[15px] leading-6 text-muted-foreground">Jullie maand, samen bijgehouden. Geen score tegen elkaar.</p>
      {app.mode === "demo" ? (
        <div className="grid gap-3">
          <Button className="h-12 text-base" data-testid="demo-harm" disabled={busy} onClick={() => run(() => app.continueDemo(DEMO_HARM_ID))}>
            Doorgaan als Harm
          </Button>
          <Button className="h-12 text-base" variant="secondary" data-testid="demo-partner" disabled={busy} onClick={() => run(() => app.continueDemo(DEMO_PARTNER_ID))}>
            Doorgaan als Partner
          </Button>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Dit is de demomodus op deze computer, met voorbeeldboekingen zoals Nettorama. Koppel Supabase om het op twee iPhones te gebruiken.
          </p>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => (creating ? app.signUp(email, password) : app.signIn(email, password)));
          }}
        >
          <Input type="email" autoComplete="email" inputMode="email" placeholder="E-mail" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 text-base md:text-base" required />
          <Input type="password" autoComplete={creating ? "new-password" : "current-password"} placeholder="Wachtwoord" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 text-base md:text-base" minLength={6} required />
          <Button type="submit" className="h-12 text-base" disabled={busy}>
            {creating ? "Account maken" : "Inloggen"}
          </Button>
          <button type="button" className="text-sm font-medium text-primary" onClick={() => setCreating((value) => !value)}>
            {creating ? "Ik heb al een account" : "Account maken"}
          </button>
        </form>
      )}
      {localError ? <p className="text-sm text-[#FF3B30]">{localError}</p> : null}
    </AccessShell>
  );
}

function AccessShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-4 px-5 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <p className="text-sm font-medium text-primary">MoneyMoment</p>
      <h1 className="text-[34px] leading-tight font-bold tracking-tight">{title}</h1>
      {children}
      <p className="mt-auto pt-6 text-center text-[11px] text-muted-foreground">versie {APP_VERSION}</p>
    </main>
  );
}
