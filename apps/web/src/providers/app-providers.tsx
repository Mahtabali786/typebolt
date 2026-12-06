"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { createQueryClient } from "@/lib/query-client";

import { AuthProvider } from "./auth-provider";
import { ThemeSync } from "./theme-sync";

export function AppProviders({ children }: { children: ReactNode }) {
  // One client per browser session; useState keeps it stable across re-renders.
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
