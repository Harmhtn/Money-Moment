"use client";

import { CloseScreen } from "@/components/app/close-screen";
import { Spinner } from "@/components/app/widgets";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<Spinner label="Afsluiting laden…" />}>
      <CloseScreen />
    </Suspense>
  );
}
