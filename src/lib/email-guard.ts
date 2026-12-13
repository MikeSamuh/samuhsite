// Keeping email addresses out of reach of harvesters (Mike, 13 Dec 2026).
//
// A harvester reads a page's HTML, and sometimes its scripts, for anything
// shaped like name@domain or mailto:. So no address is ever sent as plain
// text: not in the HTML, not in the page data Next.js sends beside it, not
// in a script. An address crosses to the browser as a code (encodeEmail),
// and <Email> (src/components/site/Email.tsx) shows it written out and
// clickable, as a visitor expects.
//
// The code is not secret and not encryption. It only has to be something
// no harvester bothers to undo.

const MARK = "e1:";
const KEY = 0x2a;

/** an address, a code, or something else entirely: is it a code? */
export const isEmailCode = (s: string) => s.startsWith(MARK);

/** The address as a code: reversed, each character turned, in hex.
 *  A code given back unchanged, so encoding twice is safe. */
export function encodeEmail(address: string): string {
  if (!address || isEmailCode(address)) return address;
  let hex = "";
  for (let i = address.length - 1; i >= 0; i--) hex += (address.charCodeAt(i) ^ KEY).toString(16).padStart(4, "0");
  return MARK + hex;
}

/** The address a code stands for. A plain address given back unchanged. */
export function decodeEmail(code: string): string {
  if (!isEmailCode(code)) return code;
  const hex = code.slice(MARK.length);
  let out = "";
  for (let i = hex.length - 4; i >= 0; i -= 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16) ^ KEY);
  return out;
}

/** an address as a code, in running text */
export const EMAIL_CODE_IN_TEXT = /e1:(?:[0-9a-f]{4})+/g;

/** anything shaped like an address, in running text */
export const EMAIL_IN_TEXT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

/** HTML from the admin's editor with its addresses out of a harvester's
 *  reach: a mailto link points at `fallback` and carries the code (the
 *  page's EmailLinks listener puts the address back on a visitor's touch),
 *  and an address in the text is broken by a piece no visitor sees. */
export function guardEmailsInHtml(html: string, fallback: string): string {
  return html
    .replace(/href=(["'])mailto:([^"'?]+)([^"']*)\1/gi, (_m, q: string, address: string) => `href=${q}${fallback}${q} data-email=${q}${encodeEmail(address)}${q}`)
    .replace(EMAIL_IN_TEXT, (address) => {
      const at = address.indexOf("@");
      return `${address.slice(0, at)}<span hidden aria-hidden="true"> null </span>&#64;${address.slice(at + 1)}`;
    });
}
