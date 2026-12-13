// SAMUH's public contact details, from the client. null shows a visible
// TODO(content) wherever it is used. Never fill these with a guess: see
// CLAUDE.md rule 1.

import { decodeEmail } from "@/lib/email-guard";

/** The address visitors write to, from the client, 12 October 2026:
 *  hello at samuh dot org. Kept as a code and put together when the module
 *  loads, so no script the browser downloads holds it as plain text
 *  (src/lib/email-guard.ts). To change it, run
 *  `encodeEmail("new address")` and paste the result here. */
export const CONTACT_EMAIL: string | null = decodeEmail("e1:004d0058004500040042005f0047004b0059006a004500460046004f0042");

/** the number, from Wilfred on 21 October 2026, as shown; tel: links strip it to digits */
export const CONTACT_PHONE: string | null = "+1 646-374-8110";

/** the same number as the client says it: 1 MIND 74-8110 */
export const CONTACT_PHONE_VANITY: string | null = "1 MIND 74-8110";

/** the Google Business Profile, from Wilfred on 21 October 2026. Not a link on the site, a sameAs in the Organization data */
export const GOOGLE_BUSINESS_URL: string | null = "https://share.google/NYfQ6bvAgSAXnlUNI";
