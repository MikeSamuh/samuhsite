// GA4 events. A no-op until Google Tag Manager is on the page, which is
// after the visitor allows it (src/components/site/Consent.tsx). Each event
// goes to the dataLayer twice over: as a gtag event, which a Google tag in
// the container picks up by itself, and as a Tag Manager event of the same
// name with a `samuh_` prefix, for a trigger in the container to use.
// Use one or the other in Tag Manager, not both, or the event counts twice.
// Spec: docs/sprint-intakes.md, "Analytics".

import type { LeadFlow } from "./lead";

interface AnalyticsEvents {
  lead_submit: { flow: LeadFlow };
  /** the email box was submitted, before any hand-off to the platform */
  start_submit: { intent: "leadq" | "teamq" };
  /** the first slider move on the TeamQ teaser */
  teaser_interact: { factor: string };
  /** the Google booking embed was shown */
  booking_open: Record<string, never>;
}

declare global {
  interface Window {
    gtag?: (command: "event", event: string, params?: object) => void;
    dataLayer?: object[];
  }
}

export function track<E extends keyof AnalyticsEvents>(
  event: E,
  ...[params]: AnalyticsEvents[E] extends Record<string, never>
    ? []
    : [params: AnalyticsEvents[E]]
): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", event, params);
  window.dataLayer?.push({ event: `samuh_${event}`, ...(params ?? {}) });
}
