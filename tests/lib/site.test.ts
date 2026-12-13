import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { OFF, PAGES, SECTIONS, type PageId } from "@/lib/layout";
import {
  CAREERS_PATH,
  NAV_MENUS,
  PLATFORM_HANDOFF,
  ROUTES,
  SITE,
  TEAMQ_PATH,
  navHref,
  pageFromPath,
  platformLink,
  type NavItem,
} from "@/lib/site";

const pageIds = PAGES.map((p) => p.id);
const sectionIds = SECTIONS.map((s) => s.id);

describe("ROUTES", () => {
  it("has a path for every page, and for nothing else", () => {
    expect(Object.keys(ROUTES).sort()).toEqual([...pageIds].sort());
  });

  it("holds site paths: a leading slash, no trailing slash, no hash, no query", () => {
    for (const [page, route] of Object.entries(ROUTES)) {
      expect(route, page).toMatch(/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/);
    }
    expect(ROUTES.home).toBe("/");
  });

  it("sends the way in to the contact page", () => {
    expect(ROUTES.start).toBe(ROUTES.contact);
  });
});

describe("the other paths", () => {
  it("are site paths too", () => {
    for (const p of [CAREERS_PATH, TEAMQ_PATH, PLATFORM_HANDOFF.path]) expect(p).toMatch(/^\/[a-z0-9-]+$/);
  });

  it("the hand-off names the two fields the platform is sent", () => {
    expect(Object.keys(PLATFORM_HANDOFF.fields).sort()).toEqual(["email", "intent"]);
  });
});

describe("SITE", () => {
  it("orders home sections that exist, each once", () => {
    const order = SITE.order ?? [];
    expect(order.length).toBeGreaterThan(0);
    expect(new Set(order).size).toBe(order.length);
    for (const id of order) expect(sectionIds).toContain(id);
  });

  it("opens the home on the hero", () => {
    expect(SITE.order?.[0]).toBe("hero");
  });

  it("links nav pages that exist and are nav pages, each once", () => {
    const links = SITE.nav?.links ?? [];
    expect(new Set(links).size).toBe(links.length);
    for (const id of links) expect(PAGES.find((p) => p.id === id)?.nav, id).toBe(true);
  });

  it("picks, for every section, a variant that section has", () => {
    for (const section of SECTIONS) {
      const picked = SITE.layout.sections[section.id];
      expect([...section.variants.map((v) => v.id), `${section.id}-${OFF}`], section.id).toContain(picked);
    }
  });

  it("carries the choices it names over the frozen frame", () => {
    expect(SITE.layout.sections).toMatchObject({ hero: "hero-cinema", meaning: "meaning-block", who: "who-cards", circles: "circles-morph", thesis: "thesis-band", cards: "cards-one" });
  });

  it("reveals only sections that exist", () => {
    for (const id of SITE.copy?.revealSections ?? []) expect(sectionIds).toContain(id);
  });

  it("points its links and images at the site", () => {
    expect(SITE.copy?.tool?.ctaHref).toMatch(/^\//);
    for (const [, , image] of SITE.copy?.cards ?? []) {
      expect(image).toMatch(/^\//);
      expect(fs.existsSync(path.join(process.cwd(), "public", image)), image).toBe(true);
    }
  });
});

describe("NAV_MENUS", () => {
  const menus = Object.entries(NAV_MENUS) as [PageId, NavItem[]][];

  it("lists only under pages that exist", () => {
    for (const [page] of menus) expect(pageIds).toContain(page);
  });

  it("gives every item a label and somewhere to go", () => {
    for (const [page, items] of menus) {
      expect(new Set(items.map((i) => i.label)).size, page).toBe(items.length);
      for (const item of items) {
        expect(item.label).not.toBe("");
        expect(navHref(item)).toMatch(/^(\/|https:\/\/)/);
        if (item.page) expect(pageIds).toContain(item.page);
      }
    }
  });

  it("keeps each list on its own page, one section per item", () => {
    for (const [page, items] of menus) {
      const hrefs = items.map(navHref);
      expect(new Set(hrefs).size, page).toBe(hrefs.length);
      for (const item of items) {
        expect(item.page).toBe(page);
        expect(navHref(item)).toBe(`${ROUTES[page]}#${item.hash}`);
      }
    }
  });
});

describe("navHref", () => {
  it("goes to a section of a page", () => {
    expect(navHref({ label: "x", page: "solutions", hash: "sprints" })).toBe(`${ROUTES.solutions}#sprints`);
  });

  it("goes to the page itself with no hash", () => {
    expect(navHref({ label: "x", page: "about" })).toBe(ROUTES.about);
  });

  it("goes to the home, or a section of it, when no page is named", () => {
    expect(navHref({ label: "x" })).toBe("/");
    expect(navHref({ label: "x", hash: "assess" })).toBe("/#assess");
  });

  it("goes to a path as it is, over a page", () => {
    expect(navHref({ label: "x", path: "/careers", page: "about", hash: "team" })).toBe("/careers");
  });

  it("goes out, over everything else", () => {
    expect(navHref({ label: "x", external: "https://example.com", path: "/careers", page: "about" })).toBe("https://example.com");
  });
});

describe("pageFromPath", () => {
  it("reads the home", () => {
    expect(pageFromPath("/")).toBe("home");
    expect(pageFromPath("")).toBe("home");
  });

  it("reads every page from its own route, with or without a trailing slash", () => {
    for (const page of pageIds) {
      // the way in shares the contact page's route, which is read as contact
      const expected = page === "start" ? "contact" : page;
      expect(pageFromPath(ROUTES[page]), page).toBe(expected);
      if (page !== "home") expect(pageFromPath(`${ROUTES[page]}/`), page).toBe(expected);
    }
  });

  it("reads a page under a route as that page", () => {
    expect(pageFromPath(`${ROUTES.insights}/introduction`)).toBe("insights");
    expect(pageFromPath(`${ROUTES.insights}/introduction/`)).toBe("insights");
  });

  it("reads anything else as the home, a path that only starts like a route included", () => {
    expect(pageFromPath("/teamq")).toBe("home");
    expect(pageFromPath(`${ROUTES.insights}-old`)).toBe("home");
    expect(pageFromPath(`/x${ROUTES.about}`)).toBe("home");
  });
});

describe("platformLink", () => {
  const withPlatform = async (url: string | undefined) => {
    if (url === undefined) delete process.env.NEXT_PUBLIC_PLATFORM_URL;
    else process.env.NEXT_PUBLIC_PLATFORM_URL = url;
    vi.resetModules();
    return import("@/lib/site");
  };

  it("has nowhere to send anyone until the platform's address is set", async () => {
    for (const unset of [undefined, ""]) {
      const site = await withPlatform(unset);
      expect(site.PLATFORM_URL).toBeNull();
      for (const intent of ["leadq", "teamq", "login"] as const) expect(site.platformLink(intent)).toBeNull();
    }
  });

  it("sends a door to the platform's start, with its intent, and login to the login", async () => {
    const site = await withPlatform("https://platform.example.com");
    expect(site.PLATFORM_URL).toBe("https://platform.example.com");
    expect(site.platformLink("leadq")).toBe("https://platform.example.com/start?intent=leadq");
    expect(site.platformLink("teamq")).toBe("https://platform.example.com/start?intent=teamq");
    expect(site.platformLink("login")).toBe("https://platform.example.com/login");
  });

  it("takes one trailing slash off the address", async () => {
    const site = await withPlatform("https://platform.example.com/");
    expect(site.platformLink("login")).toBe("https://platform.example.com/login");
  });

  it("answers for the address the module was loaded with", () => {
    const expected = process.env.NEXT_PUBLIC_PLATFORM_URL ? expect.stringContaining("/login") : null;
    expect(platformLink("login")).toEqual(expected);
  });
});
