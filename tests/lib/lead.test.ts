import { describe, expect, it } from "vitest";
import { EMAIL_SHAPE, PERSONAL_DOMAINS } from "@/lib/lead";

describe("EMAIL_SHAPE", () => {
  it.each(["name@company.com", "a.b+c@sub.example.co.uk", "x@y.z"])("accepts %s", (email) => {
    expect(EMAIL_SHAPE.test(email)).toBe(true);
  });

  it.each([
    ["nothing", ""],
    ["no at sign", "name.company.com"],
    ["no dot after the at sign", "name@company"],
    ["nothing before the at sign", "@company.com"],
    ["nothing after the dot", "name@company."],
    ["a space inside", "na me@company.com"],
    ["a space at the end", "name@company.com "],
    ["two at signs", "name@@company.com"],
  ])("rejects an address with %s", (_why, email) => {
    expect(EMAIL_SHAPE.test(email)).toBe(false);
  });
});

describe("PERSONAL_DOMAINS", () => {
  it("holds bare lowercase domains, so a lowercased address matches", () => {
    expect(PERSONAL_DOMAINS.size).toBeGreaterThan(0);
    for (const domain of PERSONAL_DOMAINS) {
      expect(domain).toBe(domain.trim().toLowerCase());
      expect(domain).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
    }
  });

  it("names the large mail providers and no company", () => {
    for (const domain of ["gmail.com", "outlook.com", "icloud.com", "proton.me"]) expect(PERSONAL_DOMAINS.has(domain)).toBe(true);
    expect(PERSONAL_DOMAINS.has("samuh.org")).toBe(false);
  });
});
