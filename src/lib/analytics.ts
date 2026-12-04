// GA4 events. A no-op until the GA4 tag is on the page, which is after the
// visitor allows analytics (src/components/site/Consent.tsx).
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
  /** "Download the case study" on the home page */
  case_study_download: Record<string, never>;
}

declare global {
  interface Window {
    gtag?: (command: "event", event: string, params?: object) => void;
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
}
