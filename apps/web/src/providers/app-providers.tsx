"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { createQueryClient } from "@/lib/query-client";

import { AppearanceLayer } from "@/features/appearance/components/appearance-layer";
import { AppearanceSync } from "@/features/appearance/components/appearance-sync";
import { ChosenPattern } from "@/features/appearance/components/chosen-pattern";
import { ChosenThemeSync } from "@/features/appearance/components/chosen-theme-sync";
import { GuestImport } from "@/features/typing/components/guest-import";

import { AuthProvider } from "./auth-provider";
import { ThemeIcon } from "./theme-icon";
import { ThemeSync } from "./theme-sync";

export function AppProviders({ children }: { children: ReactNode }) {
  // One client per browser session; useState keeps it stable across re-renders.
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <ThemeIcon />
      <AuthProvider>
        {/* Site-wide theme, background and effects (Settings → Appearance). */}
        <AppearanceSync />
        {/* The theme chosen in the settings, applied to every page. */}
        <ChosenThemeSync />
        {/* And its background pattern, behind every page. */}
        <ChosenPattern />
        <AppearanceLayer />
        {/* Tests typed before signing up move to the new account. */}
        <GuestImport />
        {children}
      </AuthProvider>
    </QueryClientProvider>
  );
}
