import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL } from "@/lib/contact-details";
import { EMAIL_CODE_IN_TEXT, EMAIL_IN_TEXT, decodeEmail, encodeEmail, guardEmailsInHtml, isEmailCode } from "@/lib/email-guard";

const ADDRESS = "team@example.com";
const shaped = (s: string) => s.match(new RegExp(EMAIL_IN_TEXT.source, "g")) ?? [];

describe("encodeEmail and decodeEmail", () => {
  it("turns an address into a code that holds nothing shaped like an address", () => {
    const code = encodeEmail(ADDRESS);
    expect(isEmailCode(code)).toBe(true);
    expect(code).not.toContain("@");
    expect(code).not.toContain("example");
    expect(shaped(code)).toEqual([]);
  });

  it("gives the address back, whatever its characters", () => {
    for (const a of [ADDRESS, "first.last+tag@sub.example.co.uk", "a@b.io", "josé@example.com"]) expect(decodeEmail(encodeEmail(a))).toBe(a);
  });

  it("leaves a code alone when asked to encode it again", () => {
    const code = encodeEmail(ADDRESS);
    expect(encodeEmail(code)).toBe(code);
  });

  it("leaves a plain address, and an empty string, alone when asked to decode", () => {
    expect(decodeEmail(ADDRESS)).toBe(ADDRESS);
    expect(decodeEmail("")).toBe("");
    expect(encodeEmail("")).toBe("");
  });

  it("finds a code in running text", () => {
    const code = encodeEmail(ADDRESS);
    expect(`write to ${code}. Thanks`.match(new RegExp(EMAIL_CODE_IN_TEXT.source, "g"))).toEqual([code]);
  });
});

describe("EMAIL_IN_TEXT", () => {
  it("finds each address in a sentence and stops before the full stop", () => {
    expect(shaped("Write to team@example.com. Or to first.last@sub.example.org, soon.")).toEqual(["team@example.com", "first.last@sub.example.org"]);
  });

  it("finds nothing in text with no address", () => {
    expect(shaped("Follow @samuh on the site samuh.org, 9 to 5.")).toEqual([]);
  });
});

describe("the contact address", () => {
  it("is put together from its code into a real address", () => {
    expect(CONTACT_EMAIL).not.toBeNull();
    expect(isEmailCode(CONTACT_EMAIL ?? "")).toBe(false);
    expect(shaped(CONTACT_EMAIL ?? "")).toEqual([CONTACT_EMAIL]);
  });
});

describe("guardEmailsInHtml", () => {
  it("points a mailto link at the fallback and carries the address as a code", () => {
    const out = guardEmailsInHtml(`<p><a href="mailto:${ADDRESS}">Write to us</a></p>`, "/contact");
    expect(out).toBe(`<p><a href="/contact" data-email="${encodeEmail(ADDRESS)}">Write to us</a></p>`);
  });

  it("drops a mailto link's subject with the address, and keeps the quote style", () => {
    const out = guardEmailsInHtml(`<a href='mailto:${ADDRESS}?subject=Hello'>x</a>`, "/contact");
    expect(out).toBe(`<a href='/contact' data-email='${encodeEmail(ADDRESS)}'>x</a>`);
  });

  it("breaks an address in the text so that neither the markup nor its text reads as one", () => {
    const out = guardEmailsInHtml(`<p>Write to ${ADDRESS}.</p>`, "/contact");
    expect(shaped(out)).toEqual([]);
    expect(shaped(out.replace(/<[^>]*>/g, "").replace(/&#64;/g, "@"))).toEqual([]);
    expect(out).toContain(`<span hidden aria-hidden="true">`);
  });

  it("guards a link whose text is the address too, and leaves other HTML as it came", () => {
    const out = guardEmailsInHtml(`<h2>Apply</h2><p><a href="mailto:${ADDRESS}">${ADDRESS}</a> or <a href="https://example.com/a">here</a></p>`, "/contact");
    expect(shaped(out)).toEqual([]);
    expect(out).not.toContain("mailto:");
    expect(out).toContain(`<h2>Apply</h2>`);
    expect(out).toContain(`<a href="https://example.com/a">here</a>`);
  });
});
