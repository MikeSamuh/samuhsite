import { describe, expect, it } from "vitest";
import { DEFAULTS, type PageKey } from "@/lib/content/defaults";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_VANITY } from "@/lib/contact-details";
import { REPORT } from "@/lib/report";

type Row = Record<string, unknown>;
const pages = Object.keys(DEFAULTS) as PageKey[];

/** every field of every section of every page, with where it is */
const fields = pages.flatMap((page) =>
  Object.entries(DEFAULTS[page] as Record<string, Row>).flatMap(([section, row]) =>
    Object.entries(row).map(([field, value]) => ({ at: `${page}.${section}.${field}`, value })),
  ),
);

/** every string in the defaults, the ones inside lists included */
const strings = fields.flatMap(({ at, value }) =>
  typeof value === "string"
    ? [{ at, text: value }]
    : Array.isArray(value)
      ? value.flatMap((item: Row, i) => Object.entries(item).map(([k, v]) => ({ at: `${at}[${i}].${k}`, text: String(v) })))
      : [],
);

describe("DEFAULTS", () => {
  it("is pages of sections of fields", () => {
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      const sections = Object.entries(DEFAULTS[page] as Record<string, unknown>);
      expect(sections.length, page).toBeGreaterThan(0);
      for (const [key, section] of sections) {
        expect(section !== null && typeof section === "object" && !Array.isArray(section), `${page}.${key}`).toBe(true);
      }
    }
  });

  it("holds, in every field, a line of text or a list of rows of text", () => {
    for (const { at, value } of fields) {
      if (Array.isArray(value)) {
        for (const item of value as unknown[]) {
          expect(item !== null && typeof item === "object" && !Array.isArray(item), at).toBe(true);
          for (const [k, v] of Object.entries(item as Row)) expect(typeof v, `${at}.${k}`).toBe("string");
        }
      } else {
        expect(typeof value, at).toBe("string");
      }
    }
  });

  it("gives every row of a list the same fields", () => {
    for (const { at, value } of fields) {
      if (!Array.isArray(value) || value.length === 0) continue;
      const keys = (item: Row) => Object.keys(item).sort().join(",");
      for (const item of value as Row[]) expect(keys(item), at).toBe(keys(value[0] as Row));
    }
  });

  it("has no em dash anywhere", () => {
    expect(strings.filter(({ text }) => text.includes(String.fromCharCode(0x2014))).map(({ at }) => at)).toEqual([]);
  });

  it("has no stray space around a line", () => {
    expect(strings.filter(({ text }) => text !== text.trim()).map(({ at }) => at)).toEqual([]);
  });

  it("gives every page that has a meta section a title and a description", () => {
    for (const page of pages) {
      const meta = (DEFAULTS[page] as Record<string, Row>).meta;
      if (!meta) continue;
      expect(meta.title, page).toBeTruthy();
      expect(meta.description, page).toBeTruthy();
    }
  });

  it("takes the contact details from contact-details.ts, empty where the client gave none", () => {
    expect(DEFAULTS.global.contact).toEqual({ email: CONTACT_EMAIL ?? "", phone: CONTACT_PHONE ?? "", vanity: CONTACT_PHONE_VANITY ?? "" });
  });

  it("takes the report's kicker and links from report.ts", () => {
    expect(DEFAULTS.global.report).toMatchObject({ kicker: REPORT.kicker, page: REPORT.page, pdf: REPORT.pdf });
  });

  it("keeps the placeholders the pages fill", () => {
    expect(DEFAULTS.global.forms.step).toContain("{n}");
    expect(DEFAULTS.careers.roles.many).toContain("{n}");
  });

  it("points every link and image it holds at the site or at an https address", () => {
    const links = strings.filter(({ at }) => /\.(url|youtubeUrl|page|pdf|photo|cover)$/.test(at) && !at.startsWith("legal."));
    expect(links.length).toBeGreaterThan(0);
    for (const { at, text } of links) {
      if (text !== "") expect(text, at).toMatch(/^(\/|https:\/\/)/);
    }
  });
});
