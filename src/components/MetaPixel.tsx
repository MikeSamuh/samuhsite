// SAMUH's Meta (Facebook) Pixel. NEXT_PUBLIC_META_PIXEL_ID overrides the
// ID; it is public either way, it ships in the page source. Production
// only, so previews and local runs stay out of the ad account's numbers.
// The tag itself is rendered by Consent (src/components/site/Consent.tsx),
// behind the visitor's yes, with GA4.
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "2982347428771375";

/** the pixel's ID where the pixel runs, else null. Read on the server */
export function metaPixelId(): string | null {
  return process.env.VERCEL_ENV === "production" ? PIXEL_ID : null;
}
