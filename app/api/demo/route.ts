import {
  demoAddCategory,
  demoAddExpense,
  demoBookFixed,
  demoCloseMonth,
  demoCreateInvite,
  demoDeleteExpense,
  demoExport,
  demoReset,
  demoSaveCategory,
  demoSetBudget,
  demoState,
  demoUpdateExpense,
  demoUpdateHousehold,
  demoUpdateProfile,
  demoUsers,
} from "@/lib/server/demo-store";
import type { MonthKey } from "@/lib/types";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Body = {
  action: string;
  userId?: string;
  months?: MonthKey[];
  [key: string]: unknown;
};

function monthsOf(body: Body): MonthKey[] {
  const months = Array.isArray(body.months) ? body.months : [];
  return months.filter(
    (month) =>
      month &&
      Number.isInteger(month.year) &&
      Number.isInteger(month.month) &&
      month.month >= 1 &&
      month.month <= 12,
  );
}

function demoClosed(): NextResponse | null {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "De demo werkt alleen op je eigen computer, met npm run dev." }, { status: 404 });
  }
  return null;
}

export async function GET() {
  const closed = demoClosed();
  if (closed) return closed;
  return NextResponse.json({ users: demoUsers });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Verzoek klopt niet" }, { status: 400 });
  }
  const closed = demoClosed();
  if (closed) return closed;
  const userId = body.userId ?? "";
  const months = monthsOf(body);
  try {
    switch (body.action) {
      case "state":
        return NextResponse.json(await demoState(userId, months));
      case "addExpense":
        return NextResponse.json(await demoAddExpense(userId, body.expense as never, months));
      case "updateExpense":
        return NextResponse.json(
          await demoUpdateExpense(userId, String(body.expenseId), body.patch as never, months),
        );
      case "deleteExpense":
        return NextResponse.json(await demoDeleteExpense(userId, String(body.expenseId), months));
      case "setBudget":
        return NextResponse.json(await demoSetBudget(userId, body.budget as never, months));
      case "addCategory":
        return NextResponse.json(await demoAddCategory(userId, body.category as never, months));
      case "saveCategory":
        return NextResponse.json(await demoSaveCategory(userId, body.category as never, months));
      case "bookFixed":
        return NextResponse.json(await demoBookFixed(userId, body.fixed as never, months));
      case "closeMonth":
        return NextResponse.json(
          await demoCloseMonth(userId, Number(body.year), Number(body.month), months),
        );
      case "createInvite":
        return NextResponse.json(await demoCreateInvite(userId, months));
      case "updateProfile":
        return NextResponse.json(await demoUpdateProfile(userId, String(body.displayName ?? ""), months));
      case "updateHousehold":
        return NextResponse.json(await demoUpdateHousehold(userId, String(body.name ?? ""), months));
      case "export":
        return NextResponse.json(await demoExport(userId));
      case "reset":
        return NextResponse.json(await demoReset(userId, months));
      default:
        return NextResponse.json({ error: "Onbekende actie" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Er ging iets mis";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
