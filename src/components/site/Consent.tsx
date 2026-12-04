"use client";

import Script from "next/script";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cssVars } from "@/lib/tokens";
import { lockedCombo } from "@/lib/layout";
import { SITE } from "@/lib/site";
import "./consent.css";

// Cookie consent (3 Dec 2026, the M4 item in docs/milestones.md). Google
// Tag Manager, which carries GA4, and the Meta Pixel set cookies, so neither loads until the visitor says yes:
// the tags are rendered here, behind the choice, and nowhere else.
//
// What it does, each a rule of the ePrivacy and GDPR guidance:
// - nothing is set before an answer, and nothing is pre-ticked
// - declining is one click on the first layer, the same size as accepting
// - the purposes are separate: analytics (GA4) and marketing (the Meta
//   Pixel) can be taken one without the other, under Cookie settings
// - the choice can be changed or withdrawn at any time, as easily as it
//   was given: "Cookies" in the footer, or any link to #cookies or element
//   marked data-cookie-settings, opens the settings
// - withdrawing takes effect: the tags' cookies are deleted and the page
//   reloads without them
// - the answer is asked again after twelve months
// - Tag Manager loads once either purpose is allowed and is told the
//   answer through Consent Mode before it starts, so the Google tags in
//   the container run only for what was allowed: with analytics alone GA4
//   keeps no advertising signals, with marketing alone it sets no
//   analytics cookie. A tag in the container that is not Google's must be
//   given the matching consent check in Tag Manager itself
// The choice is kept in localStorage, on the visitor's own browser;
// nothing about it reaches a server. Vercel Analytics sets no cookie and
// is not behind this.
//
// Everyone is asked, not only visitors in Europe: the site is static and
// does not know where a visitor is. The question shows on every
// deployment, so it can be seen and tested locally; the pixel itself only
// and Tag Manager only ever load in production (src/lib/tags.ts).

const KEY = "samuh-consent";
const CHANGED = "samuh-consent-changed";
const OPEN = "samuh-consent-open";
/** how long an answer stands before it is asked again */
const KEEP = 365 * 24 * 60 * 60 * 1000;
/** the cookies the two tags set, by the start of their names */
const TAG_COOKIES = /^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/;

interface Choice { analytics: boolean; marketing: boolean }

/** the stored answer as it is kept, or "" for none; "?" before the browser is known */
let memory = "";
const read = (): string => {
  try { return window.localStorage.getItem(KEY) ?? ""; } catch { return memory; }
};
const parse = (raw: string): Choice | null => {
  if (!raw || raw === "?") return null;
  try {
    const v = JSON.parse(raw) as { a?: unknown; m?: unknown; t?: unknown };
    if (typeof v.t !== "number" || Date.now() - v.t > KEEP) return null;
    return { analytics: v.a === true, marketing: v.m === true };
  } catch {
    return null;
  }
};
const forget = () => {
  const host = window.location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (!TAG_COOKIES.test(name)) continue;
    for (const d of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ""}`;
  }
};
const write = (next: Choice) => {
  const before = parse(read());
  memory = JSON.stringify({ a: next.analytics, m: next.marketing, t: Date.now() });
  try { window.localStorage.setItem(KEY, memory); } catch { /* kept in memory, for this page */ }
  // a tag that was running and is now refused: its cookies go, and the page comes back without it
  if ((before?.analytics && !next.analytics) || (before?.marketing && !next.marketing)) {
    forget();
    window.location.reload();
    return;
  }
  window.dispatchEvent(new Event(CHANGED));
};
const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGED, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(CHANGED, cb); window.removeEventListener("storage", cb); };
};

export function Consent({ gtm, pixel }: { /** the Tag Manager container, where it runs */ gtm?: string | null; /** the Meta Pixel ID, where the pixel runs */ pixel?: string | null }) {
  // "?" on the server and through hydration, so nobody who has answered sees the question flash
  const raw = useSyncExternalStore(subscribe, read, () => "?");
  const choice = parse(raw);
  const asked = raw !== "?";
  const dialog = useRef<HTMLDialogElement>(null);
  // the settings' own switches, set from the stored answer each time they open
  const [draft, setDraft] = useState<Choice>({ analytics: false, marketing: false });

  const openSettings = () => {
    setDraft(parse(read()) ?? { analytics: false, marketing: false });
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  };
  const answer = (next: Choice) => {
    dialog.current?.close();
    write(next);
  };

  // "Cookies" in the footer, a link to #cookies, or anything marked data-cookie-settings opens the settings
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-cookie-settings], a[href$="#cookies"]');
      if (!el) return;
      e.preventDefault();
      window.dispatchEvent(new Event(OPEN));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  useEffect(() => {
    const on = () => openSettings();
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);

  const stats = choice?.analytics ? "granted" : "denied";
  const ads = choice?.marketing ? "granted" : "denied";
  return (
    <>
      {gtm && (choice?.analytics || choice?.marketing) ? (
        // the answer first, as Consent Mode's default, then Tag Manager's own loader
        <Script id="gtm" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{analytics_storage:'${stats}',ad_storage:'${ads}',ad_user_data:'${ads}',ad_personalization:'${ads}'});(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}
        </Script>
      ) : null}
      {choice?.marketing && pixel ? (
        // the pixel follows client-side route changes by itself (it listens
        // to the History API), so one PageView call covers every page
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
        </Script>
      ) : null}

      {/* the site's own tokens: both sit outside the shell that sets them */}
      {asked && !choice ? (
        <div className="consent" role="region" aria-label="Cookies" style={cssVars(lockedCombo(SITE.layout.bg))}>
          <p className="consent-text">We use cookies to measure visits to this site and how our ads perform. Nothing is set unless you accept, and you can change your mind at any time under Cookies in the footer.{" "}<a className="consent-link" href="/cookies">Cookie policy</a></p>
          <div className="consent-actions">
            <button type="button" className="consent-link" onClick={openSettings}>Cookie settings</button>
            <button type="button" className="consent-btn" onClick={() => answer({ analytics: false, marketing: false })}>Decline</button>
            <button type="button" className="consent-btn consent-yes" onClick={() => answer({ analytics: true, marketing: true })}>Accept all</button>
          </div>
        </div>
      ) : null}

      <dialog className="consent-dialog" ref={dialog} aria-labelledby="consent-title" style={cssVars(lockedCombo(SITE.layout.bg))} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="consent-panel">
          <h2 className="consent-title" id="consent-title">Cookie settings</h2>
          <p className="consent-text">Choose what this site may set on your device. You can come back here at any time from Cookies in the footer.</p>
          <ul className="consent-list">
            <li>
              <span className="consent-name">Necessary</span>
              <span className="consent-note">Remembers this choice, on your own browser. Nothing here tracks you.</span>
              <span className="consent-fixed">Always on</span>
            </li>
            <li>
              <label className="consent-name" htmlFor="consent-analytics">Analytics</label>
              <span className="consent-note">Google Analytics, through Google Tag Manager: how visitors find and use the site.</span>
              <input id="consent-analytics" className="consent-switch" type="checkbox" role="switch" checked={draft.analytics} onChange={(e) => setDraft((d) => ({ ...d, analytics: e.target.checked }))} />
            </li>
            <li>
              <label className="consent-name" htmlFor="consent-marketing">Marketing</label>
              <span className="consent-note">Meta Pixel: how our ads on Facebook and Instagram perform.</span>
              <input id="consent-marketing" className="consent-switch" type="checkbox" role="switch" checked={draft.marketing} onChange={(e) => setDraft((d) => ({ ...d, marketing: e.target.checked }))} />
            </li>
          </ul>
          <div className="consent-actions consent-actions-wide">
            <button type="button" className="consent-btn" onClick={() => answer({ analytics: false, marketing: false })}>Decline all</button>
            <button type="button" className="consent-btn" onClick={() => answer(draft)}>Save choices</button>
            <button type="button" className="consent-btn consent-yes" onClick={() => answer({ analytics: true, marketing: true })}>Accept all</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
