"use client";

import { CategoryPicker, FieldLabel } from "@/components/app/widgets";
import { useHousehold } from "@/components/app/provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatEuroInput, parseEuroToCents } from "@/lib/money";
import type { Expense } from "@/lib/types";
import { useEffect, useState } from "react";

export function ExpenseDialog({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const app = useHousehold();
  const categories = app.snapshot?.categories ?? [];
  const closes = app.snapshot?.closes ?? [];
  const [amount, setAmount] = useState("");
  const [refund, setRefund] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!expense) return;
    setAmount(formatEuroInput(expense.amountCents));
    setRefund(expense.amountCents < 0);
    setCategoryId(expense.categoryId);
    setMerchant(expense.merchant);
    setDate(expense.spentOn);
    setNote(expense.note === "Vaste last" ? "" : expense.note);
    setError(null);
    setConfirmDelete(false);
  }, [expense]);

  const closed = closes.some((item) => date.startsWith(`${item.year}-${String(item.month).padStart(2, "0")}`));

  async function save() {
    if (!expense || !categoryId) return;
    const parsed = parseEuroToCents(amount);
    if (parsed == null || parsed === 0) {
      setError("Vul een bedrag in, bijvoorbeeld 22,40");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await app.updateExpense(expense.id, {
        amountCents: refund ? -Math.abs(parsed) : Math.abs(parsed),
        categoryId,
        merchant,
        note,
        spentOn: date,
      });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Opslaan mislukt");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!expense) return;
    setBusy(true);
    try {
      await app.deleteExpense(expense.id);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Verwijderen mislukt");
      setBusy(false);
    }
  }

  return (
    <Dialog open={expense != null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent position="bottom" showCloseButton>
        <DialogHeader>
          <DialogTitle>Uitgave wijzigen</DialogTitle>
          <DialogDescription>Jullie mogen allebei elkaars boekingen aanpassen, ook in een eerdere maand.</DialogDescription>
        </DialogHeader>
        {confirmDelete ? (
          <div className="grid gap-3">
            <p>Deze uitgave verwijderen? Een afgesloten maand rekenen we daarna opnieuw uit.</p>
            <Button variant="destructive" className="h-12 text-base" disabled={busy} onClick={() => void remove()}>
              Ja, verwijderen
            </Button>
            <Button variant="secondary" className="h-12 text-base" onClick={() => setConfirmDelete(false)}>
              Annuleren
            </Button>
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="flex items-end justify-between gap-3">
              <div className="flex-1">
                <FieldLabel htmlFor="edit-bedrag">Bedrag</FieldLabel>
                <Input id="edit-bedrag" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-12 text-base md:text-base" />
              </div>
              <button
                type="button"
                aria-pressed={refund}
                onClick={() => setRefund((value) => !value)}
                className={`h-12 rounded-xl px-3 text-sm font-medium ${refund ? "bg-[#34C759] text-white" : "bg-secondary"}`}
              >
                Teruggave
              </button>
            </div>
            <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} />
            <div>
              <FieldLabel htmlFor="edit-winkel">Winkel</FieldLabel>
              <Input id="edit-winkel" value={merchant} onChange={(event) => setMerchant(event.target.value)} className="h-12 text-base md:text-base" />
            </div>
            <div>
              <FieldLabel htmlFor="edit-datum">Datum</FieldLabel>
              <Input id="edit-datum" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-12 text-base md:text-base" />
            </div>
            <div>
              <FieldLabel htmlFor="edit-notitie">Notitie</FieldLabel>
              <Input id="edit-notitie" value={note} onChange={(event) => setNote(event.target.value)} className="h-12 text-base md:text-base" />
            </div>
            {closed ? <p className="text-[13px] text-muted-foreground">Deze maand is afgesloten. Na opslaan rekenen we spaarpot, reeks en badges opnieuw uit.</p> : null}
            {error ? <p className="text-sm text-[#FF3B30]">{error}</p> : null}
            <Button className="h-12 text-base" disabled={busy} onClick={() => void save()}>
              Bewaar
            </Button>
            <Button variant="destructive" className="h-12 text-base" disabled={busy} onClick={() => setConfirmDelete(true)}>
              Verwijderen
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
