import type { Metadata } from "next";
import { getPageContent } from "@/lib/content/content";
import { Marcellus, Inter, Gilda_Display, IBM_Plex_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { UtmCapture } from "@/components/lead/UtmCapture";
import { gaId, metaPixelId } from "@/lib/tags";
import { Consent } from "@/components/site/Consent";
import { SITE_NAME, SITE_URL, TAGLINE } from "@/lib/seo";
import "./globals.css";

// The locked pairing only (src/lib/layout.ts, LOCKED_HASH): Marcellus for
// display, Inter for body, Gilda for captions and eyebrows, Plex Mono for
// data. The thirty-one faces the configurator loaded went with it on
// 21 October 2026; every unused face was a font file on every page.
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--f-marcellus", display: "swap" });
const inter = Inter({ subsets: ["latin"], style: ["normal", "italic"], variable: "--f-inter", display: "swap" });
const gilda = Gilda_Display({ subsets: ["latin"], weight: "400", variable: "--f-gilda", display: "swap", preload: false });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-plex-mono", display: "swap", preload: false });

const fontVars = [marcellus, inter, gilda, plexMono].map((f) => f.variable).join(" ");

const DESCRIPTION =
  "Organizational and high-performance consulting, in partnership with Sapien Labs. Most teams leak performance through their environment, not their effort. SAMUH finds where yours is leaking, and gives you the practices to close it.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} · ${TAGLINE}`, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  robots: { index: true, follow: true },
  // Search Console's HTML tag method. The value is the content attribute
  // Google shows, set in Vercel's env; nothing renders without it
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // the cookie banner's words are the admin's (Site-wide, Cookie banner)
  const { consent } = await getPageContent("global");
  return (
    <html lang="en">
      <body className={fontVars}>
        <UtmCapture />
        {children}
        {/* GA4 and the Meta Pixel both wait
            for the visitor's yes to cookies. Vercel Analytics sets none and
            runs regardless, once it is switched on for the project */}
        <Consent ga={gaId()} pixel={metaPixelId()} words={consent} />
        <Analytics />
      </body>
    </html>
  );
}
