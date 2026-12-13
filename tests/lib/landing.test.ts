import { describe, expect, it } from "vitest";
import { ADMIN_BASE } from "@/lib/admin/paths";
import { LANDING, LANDING_BASE, landingPage } from "@/lib/landing";

describe("LANDING", () => {
  it("gives each page an id of its own", () => {
    expect(LANDING.length).toBeGreaterThan(0);
    expect(new Set(LANDING.map((l) => l.id)).size).toBe(LANDING.length);
  });

  it("keeps every page under the landing base, at its own id", () => {
    expect(LANDING_BASE).toMatch(/^\/[a-z0-9-]+$/);
    for (const page of LANDING) {
      expect(page.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(page.path).toBe(`${LANDING_BASE}/${page.id}`);
    }
  });

  it("names and describes each page for the admin's list, with the day it was added", () => {
    for (const page of LANDING) {
      expect(page.name).not.toBe("");
      expect(page.note).not.toBe("");
      expect(page.note).not.toContain(String.fromCharCode(0x2014));
      expect(page.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(page.added))).toBe(false);
    }
  });

  it("puts an editor, where a page has one, inside the admin", () => {
    for (const page of LANDING) {
      if (page.admin !== undefined) expect(page.admin).toBe(`${ADMIN_BASE}/landing/${page.id}`);
    }
  });
});

describe("landingPage", () => {
  it("finds a page by its id", () => {
    for (const page of LANDING) expect(landingPage(page.id)).toBe(page);
  });

  it("has nothing for an id it does not list", () => {
    expect(landingPage("nowhere")).toBeUndefined();
    expect(landingPage("")).toBeUndefined();
  });
});
