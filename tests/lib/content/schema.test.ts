import { describe, expect, it } from "vitest";
import { DEFAULTS, type PageKey } from "@/lib/content/defaults";
import { SCHEMA, pageSchema, type AnyFieldDef, type FieldDef } from "@/lib/content/schema";

type Row = Record<string, unknown>;
const defaults = (page: PageKey) => DEFAULTS[page] as Record<string, Row>;
const FIELD_TYPES = ["text", "textarea", "image", "url"];

/** every field in the schema, with where it is */
const fields = SCHEMA.flatMap((page) =>
  page.sections.flatMap((section) => section.fields.map((field) => ({ page: page.id, section: section.key, field, at: `${page.id}.${section.key}.${field.key}` }))),
);

/** every word the editor shows */
const words = [
  ...SCHEMA.flatMap((p) => [p.name, p.note, ...p.sections.flatMap((s) => [s.label, s.note ?? ""])]),
  ...fields.flatMap(({ field }) => [field.label, field.help ?? "", ...(field.type === "list" ? [field.itemName, ...field.fields.flatMap((f) => [f.label, f.help ?? ""])] : [])]),
];

describe("SCHEMA", () => {
  it("has one entry for every page in DEFAULTS, and for nothing else", () => {
    expect(SCHEMA.map((p) => p.id).sort()).toEqual(Object.keys(DEFAULTS).sort());
  });

  it("gives every page a name, a note and a site path to see it at", () => {
    for (const page of SCHEMA) {
      expect(page.name, page.id).not.toBe("");
      expect(page.note, page.id).not.toBe("");
      expect(page.path, page.id).toMatch(/^\/[a-z0-9/-]*(#[a-z0-9-]+)?$/);
      expect(page.sections.length, page.id).toBeGreaterThan(0);
    }
  });

  it("names each section once on its page, and each field once in its section", () => {
    for (const page of SCHEMA) {
      const keys = page.sections.map((s) => s.key);
      expect(new Set(keys).size, page.id).toBe(keys.length);
      for (const section of page.sections) {
        const fieldKeys = section.fields.map((f) => f.key);
        expect(new Set(fieldKeys).size, `${page.id}.${section.key}`).toBe(fieldKeys.length);
        expect(section.label, `${page.id}.${section.key}`).not.toBe("");
        expect(section.fields.length, `${page.id}.${section.key}`).toBeGreaterThan(0);
      }
    }
  });

  it("labels every field and gives it a type the editor has", () => {
    const check = (field: AnyFieldDef | FieldDef, at: string) => {
      expect(field.label, at).not.toBe("");
      expect([...FIELD_TYPES, "list"], at).toContain(field.type);
    };
    for (const { field, at } of fields) {
      check(field, at);
      if (field.type !== "list") continue;
      expect(field.itemName, at).not.toBe("");
      expect(field.fields.length, at).toBeGreaterThan(0);
      expect(new Set(field.fields.map((f) => f.key)).size, at).toBe(field.fields.length);
      for (const inner of field.fields) {
        check(inner, `${at}.${inner.key}`);
        expect(FIELD_TYPES, `${at}.${inner.key}`).toContain(inner.type);
      }
    }
  });

  it("sets a soft limit, where it sets one, above zero", () => {
    const limited = fields.flatMap(({ field }) => (field.type === "list" ? field.fields : [field])).filter((f) => f.max !== undefined);
    expect(limited.length).toBeGreaterThan(0);
    for (const f of limited) expect(f.max).toBeGreaterThan(0);
  });

  it("has no em dash in the words the editor shows", () => {
    expect(words.filter((w) => w.includes(String.fromCharCode(0x2014)))).toEqual([]);
  });
});

describe("SCHEMA against DEFAULTS", () => {
  it("has a default for every section", () => {
    for (const page of SCHEMA) for (const section of page.sections) expect(defaults(page.id)[section.key], `${page.id}.${section.key}`).toBeTypeOf("object");
  });

  it("has a default of the right kind for every field: a list for a list, text for the rest", () => {
    for (const { page, section, field, at } of fields) {
      const value = defaults(page)[section][field.key];
      if (field.type === "list") expect(Array.isArray(value), at).toBe(true);
      else expect(value, at).toBeTypeOf("string");
    }
  });

  it("has, in every default row of a list, exactly the fields the schema gives a row", () => {
    for (const { page, section, field, at } of fields) {
      if (field.type !== "list") continue;
      const expected = field.fields.map((f) => f.key).sort();
      (defaults(page)[section][field.key] as Row[]).forEach((row, i) => {
        expect(Object.keys(row).sort(), `${at}[${i}]`).toEqual(expected);
      });
    }
  });

  // Not so today, and perhaps on purpose (reported, not fixed here):
  // DEFAULTS holds home.hero.eyebrow and the whole of home.who, which the
  // schema does not list, so the admin's Content tab cannot edit them.
  it.todo("shows every default in the editor: no section or field in DEFAULTS is missing from the schema");

  // Not so today (reported, not fixed here): several meta descriptions in
  // DEFAULTS run past the 160 characters their own field says reads in full.
  it.todo("keeps a default within its soft limit");
});

describe("pageSchema", () => {
  it("finds a page by its id", () => {
    for (const page of SCHEMA) expect(pageSchema(page.id)).toBe(page);
  });

  it("has nothing for an id it does not know", () => {
    expect(pageSchema("nowhere")).toBeUndefined();
    expect(pageSchema("")).toBeUndefined();
  });
});
