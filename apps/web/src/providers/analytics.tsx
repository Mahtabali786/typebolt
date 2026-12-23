"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect } from "react";

import { GA_ID, privatePath } from "@/lib/track";

/** Google Analytics, loaded once the page is idle and only when configured (lib/track.ts). */
export function Analytics() {
  return GA_ID ? <GoogleAnalytics /> : null;
}

function GoogleAnalytics() {
  const pathname = usePathname();
  useEffect(() => {
    const path = privatePath(pathname);
    const location = { page_location: window.location.origin + path, page_title: path };
    window.gtag?.("config", GA_ID, {
      ...location,
      // The address people came from may hold a private path of ours.
      page_referrer: document.referrer.startsWith(window.location.origin) ? "" : document.referrer,
      send_page_view: false,
    });
    window.gtag?.("event", "page_view", location);
  }, [pathname]);
  return (
    <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="lazyOnload" />
  );
}
