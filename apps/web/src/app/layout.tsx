import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Nunito_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { APP_NAME } from "@typinglab/shared";

import { SITE_URL } from "@/lib/site";
import { analyticsScript } from "@/providers/analytics-script";
import { Analytics } from "@/providers/analytics";
import { AppProviders } from "@/providers/app-providers";
import { sessionHintScript } from "@/lib/session-hint";
import { themeInitScript } from "@/providers/theme-sync";

import "./globals.css";
import "./appearance.css";
import "./practice.css";
import "./rewards.css";
import "./analytics.css";
import "./leaderboards.css";
import "./competitions.css";
import "./result-card.css";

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
  // Only key caps and code use it: fetched where it's shown, not ahead of the page's scripts.
  preload: false,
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
  // The default (light) theme's background, whatever the device prefers.
  themeColor: "#ffffff",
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
        {analyticsScript && <script dangerouslySetInnerHTML={{ __html: analyticsScript }} />}
      </head>
      <body className="min-h-dvh font-sans">
        <AppProviders>{children}</AppProviders>
        <Analytics />
      </body>
    </html>
  );
}
