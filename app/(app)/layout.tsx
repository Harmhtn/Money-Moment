"use client";

import { AppFrame } from "@/components/app/gate";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppFrame>{children}</AppFrame>;
}
