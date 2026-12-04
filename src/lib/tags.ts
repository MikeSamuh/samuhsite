// The site's two tags, by ID. Both run on the production deployment only,
// so previews and local runs stay out of SAMUH's numbers, and both are
// rendered by Consent (src/components/site/Consent.tsx), behind the
// visitor's answer. The IDs are public either way: they ship in the page
// source. An env var overrides each.

// Google Tag Manager, SAMUH's container (Wilfred, 3 Dec 2026: it took the
// place of a GA4 measurement ID in NEXT_PUBLIC_GA_ID). GA4 is a tag inside
// the container, set up in Tag Manager, not here.
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-PGH54MZ5";
// The Meta (Facebook) Pixel
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "2982347428771375";

const live = () => process.env.VERCEL_ENV === "production";

/** the Tag Manager container where it runs, else null. Read on the server */
export const gtmId = (): string | null => (live() ? GTM_ID : null);
/** the pixel's ID where the pixel runs, else null. Read on the server */
export const metaPixelId = (): string | null => (live() ? PIXEL_ID : null);
