"use client";

import { PageHint, resetPageHints } from "@/components/app/page-hint";
import { useHousehold } from "@/components/app/provider";
import { Card, FieldLabel } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildExport, exportFilename } from "@/lib/export";
import { reloadLatestVersion } from "@/lib/reload-app";
import { APP_VERSION } from "@/lib/version";
import { todayISO } from "@/lib/dates";
import { DEMO_HARM_ID, DEMO_PARTNER_ID } from "@/lib/seed";
import { useEffect, useState } from "react";

export function SettingsScreen() {
  const app = useHousehold();
  const snapshot = app.snapshot;
  const [name, setName] = useState(snapshot?.me.displayName ?? "");
  const [household, setHousehold] = useState(snapshot?.household.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(snapshot?.me.displayName ?? "");
    setHousehold(snapshot?.household.name ?? "");
  }, [snapshot?.me.displayName, snapshot?.me.id, snapshot?.household.name]);

  if (!snapshot) return null;
  const invite = snapshot.invites[0];

  async function run(work: () => Promise<void>, ok: string) {
    setBusy(true);
    setError(null);
    try {
      await work();
      setNotice(ok);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Er ging iets mis");
    } finally {
      setBusy(false);
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice("Code gekopieerd");
    } catch {
      setNotice("Selecteer de code en kopieer hem zelf");
    }
  }

  return (
    <div className="grid w-full min-w-0 gap-5">
      <header>
        <p className="text-sm text-muted-foreground">MoneyMoment</p>
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Meer</h1>
      </header>
      <PageHint id="meer">
        Hier wijzig je je naam en de naam van het huishouden. Met een code nodig je iemand uit. Die ziet daarna dezelfde boekingen. Exporteren bewaart een bestand op je telefoon.
      </PageHint>

      <Card className="grid gap-3 p-4">
        <h2 className="font-medium">Jullie</h2>
        <ul className="divide-y divide-border">
          {snapshot.members.map((member) => (
            <li key={member.id} className="flex items-center justify-between py-2 text-sm">
              <span>{member.displayName}</span>
              {member.id === snapshot.me.id ? <span className="text-muted-foreground">jij</span> : null}
            </li>
          ))}
        </ul>
        <FieldLabel htmlFor="weergave">Jouw naam</FieldLabel>
        <Input id="weergave" value={name} onChange={(event) => setName(event.target.value)} className="h-12 text-base md:text-base" />
        <Button variant="secondary" className="h-11" disabled={busy} onClick={() => void run(() => app.updateProfile(name), "Naam bewaard")}>
          Bewaar naam
        </Button>
      </Card>

      <Card className="grid gap-3 p-4">
        <h2 className="font-medium">Huishouden</h2>
        <FieldLabel htmlFor="huishouden">Naam</FieldLabel>
        <Input id="huishouden" value={household} onChange={(event) => setHousehold(event.target.value)} className="h-12 text-base md:text-base" />
        <Button variant="secondary" className="h-11" disabled={busy} onClick={() => void run(() => app.updateHousehold(household), "Huishouden bewaard")}>
          Bewaar
        </Button>
      </Card>

      <Card className="grid gap-3 p-4">
        <h2 className="font-medium">Partner uitnodigen</h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Je partner maakt een account en vult de code in. Daarna zien jullie dezelfde uitgaven, meestal binnen een paar seconden.
        </p>
        {app.mode === "demo" ? (
          <p className="text-sm text-muted-foreground">In de demo zitten Harm en Partner al in hetzelfde huishouden. Een echte code werkt zodra Supabase is gekoppeld.</p>
        ) : null}
        {invite ? (
          <button type="button" className="rounded-xl bg-secondary py-4 text-center font-mono text-2xl tracking-[0.35em]" onClick={() => void copy(invite.code)}>
            {invite.code}
          </button>
        ) : null}
        <Button className="h-11" disabled={busy} onClick={() => void run(() => app.createInvite(), "Nieuwe code gemaakt")}>
          {invite ? "Nieuwe code" : "Maak een code"}
        </Button>
      </Card>

      {app.mode === "demo" ? (
        <Card className="grid gap-3 p-4">
          <h2 className="font-medium">Demo</h2>
          <p className="text-sm text-muted-foreground">Wissel van persoon om te zien dat beide alles mogen wijzigen. Op een echte iPhone is dit gewoon het andere account.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" className="h-11" onClick={() => void app.continueDemo(DEMO_HARM_ID)}>Harm</Button>
            <Button variant="secondary" className="h-11" onClick={() => void app.continueDemo(DEMO_PARTNER_ID)}>Partner</Button>
          </div>
          <Button variant="secondary" className="h-11" disabled={busy} onClick={() => void run(() => app.resetDemo(), "Demogegevens teruggezet")}>
            Zet de demo terug
          </Button>
        </Card>
      ) : null}

      <Card className="grid gap-3 p-4">
        <h2 className="font-medium">Gegevens exporteren</h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Download alle boekingen, notities, budgetten en afsluitingen. Dat bestand kun je aan een bot geven voor een analyse. Het blijft op je telefoon; er wordt niets doorgestuurd.
        </p>
        <Button
          className="h-11"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setError(null);
            void (async () => {
              try {
                const source = await app.exportData();
                const file = new File([JSON.stringify(buildExport(source), null, 2)], exportFilename(todayISO()), {
                  type: "application/json",
                });
                if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
                  try {
                    await navigator.share({ files: [file], title: "MoneyMoment export" });
                  } catch (caught) {
                    if (caught instanceof DOMException && caught.name === "AbortError") return;
                    throw caught;
                  }
                } else {
                  const url = URL.createObjectURL(file);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = file.name;
                  link.click();
                  URL.revokeObjectURL(url);
                }
                setNotice("Export bewaard");
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Exporteren mislukt");
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          Exporteer gegevens
        </Button>
      </Card>

      {notice ? <p className="text-sm text-[#34C759]" role="status">{notice}</p> : null}
      {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}

      <Card className="grid gap-3 p-4">
        <h2 className="font-medium">Uitleg</h2>
        <p className="text-sm leading-5 text-muted-foreground">
          De eerste keer legt elke pagina uit wat je daar doet. Die uitleg kun je opnieuw aanzetten.
        </p>
        <Button
          variant="secondary"
          className="h-11 w-full whitespace-normal"
          onClick={() => {
            resetPageHints();
            setNotice("Uitleg staat weer aan");
          }}
        >
          Laat de uitleg weer zien
        </Button>
      </Card>

      <Card className="grid gap-3 p-4">
        <h2 className="font-medium">Laatste versie</h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Nu staat hier versie {APP_VERSION}. De knop wist de bewaarde pagina en laadt MoneyMoment opnieuw. Je boekingen blijven staan.
        </p>
        <Button className="h-11" disabled={busy} onClick={() => void reloadLatestVersion()}>
          Haal de laatste versie op
        </Button>
      </Card>

      <Button variant="secondary" className="h-12 text-base" onClick={() => void app.signOut()}>
        Log uit
      </Button>
      <p className="text-[13px] leading-5 text-muted-foreground">
        Geen bankkoppeling, geen advertenties en geen meet-scripts. De badges en de reeks staan bij Spaarpot, met uitleg per badge.
      </p>
    </div>
  );
}
