import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Nunito_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { APP_NAME } from "@typinglab/shared";

import { SITE_URL } from "@/lib/site";
import { AppProviders } from "@/providers/app-providers";
import { sessionHintScript } from "@/lib/session-hint";
import { themeInitScript } from "@/providers/theme-sync";

import "./globals.css";
import "./appearance.css";
import "./academy.css";
import "./academy-journey.css";
import "./practice.css";
import "./rewards.css";
import "./analytics.css";
import "./leaderboards.css";

/**
 * The site's one reading face: Nunito Sans, a soft humanist sans that stays calm and clear
 * from small labels to headings. Monospace is kept for code and the typing text only.
 */
const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito-sans",
  display: "swap",
});
const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const DESCRIPTION =
  "Free typing tests, lessons and races. Measure every keystroke, see exactly where you hesitate, and practise what makes you faster.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${APP_NAME}: typing tests, lessons and races`, template: `%s · ${APP_NAME}` },
  description: DESCRIPTION,
  applicationName: APP_NAME,
  openGraph: { type: "website", siteName: APP_NAME, locale: "en", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f8f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c10" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${nunitoSans.variable} ${jetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: sessionHintScript }} />
      </head>
      <body className="min-h-dvh font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
