// The site's two tags, by ID. Both run on the production deployment only,
// so previews and local runs stay out of SAMUH's numbers, and both are
// rendered by Consent (src/components/site/Consent.tsx), behind the
// visitor's answer. The IDs are public either way: they ship in the page
// source.

// Google Analytics 4, SAMUH's property, loaded directly: no Tag Manager
// (Wilfred, 3 Dec 2026; a Tag Manager container stood here for a few hours
// that day). The ID is the destination of the Google tag SAMUH supplied.
// NEXT_PUBLIC_GA_ID overrides it, but only with a measurement ID, G-...:
// the variable on Vercel held a Tag Manager ID that day and is ignored.
const GA_ENV = process.env.NEXT_PUBLIC_GA_ID?.trim();
const GA_ID = GA_ENV && GA_ENV.startsWith("G-") ? GA_ENV : "G-GTW2GRE9WY";
// The Meta (Facebook) Pixel; NEXT_PUBLIC_META_PIXEL_ID overrides it
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "2982347428771375";

const live = () => process.env.VERCEL_ENV === "production";

/** the GA4 measurement ID where the tag runs, else null. Read on the server */
export const gaId = (): string | null => (live() ? GA_ID : null);
/** the pixel's ID where the pixel runs, else null. Read on the server */
export const metaPixelId = (): string | null => (live() ? PIXEL_ID : null);
