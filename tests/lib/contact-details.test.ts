import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_VANITY, GOOGLE_BUSINESS_URL } from "@/lib/contact-details";

/** Each detail is the client's, or null where the client has not given it.
 *  Never an empty string: null is what shows the TODO(content). */
const details = { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_VANITY, GOOGLE_BUSINESS_URL };

describe("the contact details", () => {
  it.each(Object.entries(details))("%s is a value with no stray space, or null", (_name, value) => {
    if (value === null) return;
    expect(typeof value).toBe("string");
    expect(value).not.toBe("");
    expect(value).toBe(value.trim());
  });

  it("the email, when there is one, is one address", () => {
    if (CONTACT_EMAIL === null) return;
    expect(CONTACT_EMAIL.split("@")).toHaveLength(2);
    expect(CONTACT_EMAIL).not.toMatch(/\s/);
  });

  it("the phone, when there is one, carries its country code and digits to dial", () => {
    if (CONTACT_PHONE === null) return;
    expect(CONTACT_PHONE).toMatch(/^\+\d/);
    expect(CONTACT_PHONE.replace(/[^+\d]/g, "")).toMatch(/^\+\d{8,15}$/);
  });

  it("the Google profile, when there is one, is an https link", () => {
    if (GOOGLE_BUSINESS_URL === null) return;
    expect(new URL(GOOGLE_BUSINESS_URL).protocol).toBe("https:");
  });
});
