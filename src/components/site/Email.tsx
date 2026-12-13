"use client";

import { useEffect, useState } from "react";
import { decodeEmail } from "@/lib/email-guard";
import { ROUTES } from "@/lib/site";

/** An email address a visitor can read, copy and click, and a harvester
 *  cannot collect (Mike, 13 Dec 2026). See src/lib/email-guard.ts.
 *
 *  `value` is the address as a code (encodeEmail), so the page data holds
 *  no address. A plain address works too, for a caller already in the
 *  browser.
 *
 *  What the HTML holds: the two halves of the address with a piece between
 *  them that no visitor sees, hears or copies, so neither the markup nor
 *  its text reads as an address. The link goes to the contact page until
 *  the visitor reaches for it (pointer, touch or keyboard focus); then it
 *  becomes the mailto. Without scripts it stays a link to the contact
 *  page, with the address still readable. */
export function Email({ value, className }: { value: string; className?: string }) {
  const [reached, setReached] = useState(false);
  const address = decodeEmail(value);
  const at = address.lastIndexOf("@");
  if (at < 1) return null;
  const reach = () => setReached(true);
  return (
    <a
      className={className}
      href={reached ? `mailto:${address}` : ROUTES.contact}
      onPointerEnter={reach}
      onPointerDown={reach}
      onTouchStart={reach}
      onFocus={reach}
      onClick={(e) => {
        // a click that came with none of the above (a script, a switch device)
        if (!reached) {
          e.preventDefault();
          setReached(true);
          window.location.href = `mailto:${address}`;
        }
      }}
    >
      {address.slice(0, at)}
      <span hidden aria-hidden="true"> null </span>
      @{address.slice(at + 1)}
    </a>
  );
}

/** For HTML the admin's editor wrote (RichBody): a mailto link in it was
 *  sent as a link to the contact page with the address as a code
 *  (guardEmailsInHtml). This puts the address back when the visitor
 *  reaches for the link. Renders nothing. */
export function EmailLinks() {
  useEffect(() => {
    const reach = (e: Event) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-email]") : null;
      if (!a) return;
      a.href = `mailto:${decodeEmail(a.dataset.email ?? "")}`;
      a.removeAttribute("data-email");
    };
    const events = ["pointerover", "pointerdown", "touchstart", "focusin"] as const;
    for (const ev of events) document.addEventListener(ev, reach, { passive: true });
    return () => { for (const ev of events) document.removeEventListener(ev, reach); };
  }, []);
  return null;
}
