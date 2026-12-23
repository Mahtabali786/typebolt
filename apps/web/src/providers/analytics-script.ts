import { GA_ID } from "@/lib/track";

/**
 * Where the law asks for consent before analytics cookies (the EEA, the UK and Switzerland),
 * they stay off: those visits are only counted without cookies.
 */
const CONSENT_REGIONS =
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(
    " ",
  );

/** Queues calls until Google's script has loaded; no advertising features, no automatic page views. */
const SETUP = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;
gtag("consent","default",{analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",region:${JSON.stringify(CONSENT_REGIONS)}});
gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
gtag("js",new Date());`;

/** Runs in <head>, so that no early event is lost; empty when analytics is off. */
export const analyticsScript = GA_ID ? SETUP : "";
