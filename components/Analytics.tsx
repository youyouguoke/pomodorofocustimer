"use client";
// The owner's analytics tags, read from lib/site-config.json (analyticsTags, which Shipsite keeps
// current) and loaded only on the production build. Each vendor's bootstrap is ordinary code and
// its script is created here, so one edit of the config changes every page. Renders nothing.
import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

type Tags = NonNullable<typeof siteConfig.analyticsTags>;

function addScript(src: string, attrs: Record<string, string> = {}): void {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  document.head.appendChild(script);
}

function loadTags(tags: Tags): void {
  const w = window as unknown as Record<string, any>;
  const { ga4, clarity, gtm, cloudflare, plausible } = tags;
  if (ga4) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () { w.dataLayer.push(arguments); };
    w.gtag("js", new Date());
    w.gtag("config", ga4);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
  }
  if (clarity) {
    w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
  }
  if (gtm) {
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
  }
  if (cloudflare) {
    addScript("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: cloudflare }) });
  }
  const plausibleSrc = plausible && typeof plausible === "object" ? plausible.src : "";
  if (plausibleSrc && plausible && typeof plausible === "object" && plausible.domain) {
    addScript(plausibleSrc, { "data-domain": plausible.domain });
  }
}

export function Analytics(): null {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (siteConfig.analyticsTags) loadTags(siteConfig.analyticsTags);
  }, []);
  return null;
}
