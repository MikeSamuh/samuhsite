"use client";

import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";
import { cssVars } from "@/lib/tokens";
import { lockedCombo } from "@/lib/layout";
import { SITE } from "@/lib/site";
import "./consent.css";

// Cookie consent (3 Dec 2026, the M4 item in docs/milestones.md). GA4 and
// the Meta Pixel set cookies, so neither loads until the visitor says yes:
// the tags are rendered here, behind the choice, and nowhere else. The
// choice is kept in localStorage, on the visitor's own browser; nothing
// about it reaches a server. Declining is one click, as easy as accepting,
// and nothing is pre-ticked. Vercel Analytics sets no cookie and is not
// behind this.
//
// Everyone is asked, not only visitors in Europe: the site is static and
// does not know where a visitor is. TODO: if SAMUH wants the tags on by
// default outside Europe, that needs the visitor's country from Vercel's
// edge, a decision for Wilfred and Mike.
//
// The choice can be changed: any link to #cookies, or any element marked
// data-cookie-settings, brings the question back.

const KEY = "samuh-consent";
const CHANGED = "samuh-consent-changed";
type Choice = "yes" | "no" | "unset" | "unknown";

const read = (): Choice => {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "yes" || v === "no" ? v : "unset";
  } catch {
    // storage is blocked: ask, and hold the answer for this page alone
    return memory;
  }
};
let memory: Choice = "unset";
const write = (v: "yes" | "no" | null) => {
  memory = v ?? "unset";
  try {
    if (v) window.localStorage.setItem(KEY, v);
    else window.localStorage.removeItem(KEY);
  } catch { /* kept in memory */ }
  window.dispatchEvent(new Event(CHANGED));
};
const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGED, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(CHANGED, cb); window.removeEventListener("storage", cb); };
};

export function Consent({ ga, pixel }: { /** the GA4 measurement ID, if set */ ga?: string; /** the Meta Pixel ID, where the pixel runs */ pixel?: string | null }) {
  // unknown on the server and through hydration, so nobody who has chosen sees the question flash
  const choice = useSyncExternalStore<Choice>(subscribe, read, () => "unknown");

  // a link to #cookies, or anything marked data-cookie-settings, asks again
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-cookie-settings], a[href$="#cookies"]');
      if (!el) return;
      e.preventDefault();
      write(null);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (!ga && !pixel) return null;
  return (
    <>
      {choice === "yes" && ga ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}',{send_page_view:true});`}
          </Script>
        </>
      ) : null}
      {choice === "yes" && pixel ? (
        // the pixel follows client-side route changes by itself (it listens
        // to the History API), so one PageView call covers every page
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
        </Script>
      ) : null}
      {choice === "unset" ? (
        // the site's own tokens: this sits outside the shell that sets them
        <div className="consent" role="region" aria-label="Cookies" style={cssVars(lockedCombo(SITE.layout.bg))}>
          <p className="consent-text">We use cookies to measure visits to this site and how our ads perform. Nothing is set unless you accept.</p>
          <div className="consent-actions">
            <button type="button" className="consent-btn" onClick={() => write("no")}>Decline</button>
            <button type="button" className="consent-btn consent-yes" onClick={() => write("yes")}>Accept</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
