import "./_mocks";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULTS } from "@/lib/content/defaults";
import { savePageContent } from "@/lib/content/content";
import { pageMeta, faqLd } from "@/lib/seo";
import { ROUTES } from "@/lib/site";
import { SECTIONS } from "@/lib/layout";
import { defaultCards } from "@/lib/admin/cards";
import { LANDING_CARDS, STATIC_PAGES, plain, textOf } from "./_kit";

/** Every public page with a fixed path: it renders, it has one main
 *  heading, the heading is the defaults', and its metadata is what
 *  pageMeta() makes of the defaults at the page's own path. */

describe.each(STATIC_PAGES)("$path", (page) => {
  it("renders with exactly one h1, the defaults' heading", async () => {
    const { default: Page } = await page.load();
    const { container } = render(await Page());
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(textOf(h1[0])).toBe(plain(page.h1));
  });

  it("has the title, description and canonical pageMeta() gives", async () => {
    const mod = await page.load();
    const meta = mod.generateMetadata ? await mod.generateMetadata() : mod.metadata;
    expect(meta).toEqual(page.meta);
    expect(meta?.alternates?.canonical).toBe(page.path);
    expect(meta?.description).toBeTruthy();
  });
});

describe("the pages' metadata", () => {
  it("is canonical at a different path on every page", () => {
    const canon = STATIC_PAGES.map((p) => p.meta.alternates?.canonical);
    expect(new Set(canon).size).toBe(STATIC_PAGES.length);
  });

  it("gives the home its title outside the site's template, and no other page", async () => {
    for (const page of STATIC_PAGES) {
      const mod = await page.load();
      const meta = mod.generateMetadata ? await mod.generateMetadata() : mod.metadata;
      if (page.path === ROUTES.home) expect(meta?.title).toEqual({ absolute: DEFAULTS.home.meta.title });
      else expect(typeof meta?.title).toBe("string");
    }
  });

  it("follows the admin's words once a page is saved", async () => {
    const title = "A title from the admin";
    await savePageContent("about", { meta: { title, description: DEFAULTS.about.meta.description } }, "test@samuh.org");
    const { generateMetadata } = await import("@/app/(site)/about/page");
    expect(await generateMetadata()).toEqual(pageMeta({ title, description: DEFAULTS.about.meta.description, path: ROUTES.about }));
  });
});

describe("the pages' words", () => {
  it("come from the store once a page is saved, and from the defaults for the rest", async () => {
    const title = "A heading from the admin";
    await savePageContent("about", { head: { title } }, "test@samuh.org");
    const { default: About } = await import("@/app/(site)/about/page");
    const { container } = render(await About());
    expect(textOf(container.querySelector("h1"))).toBe(title);
    // a field that was not saved keeps its default
    expect(container).toHaveTextContent(DEFAULTS.about.head.kicker);
    expect(container).toHaveTextContent(plain(DEFAULTS.about.team.title));
  });
});

describe("structured data", () => {
  const ld = (container: HTMLElement) => [...container.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? "null") as unknown);

  it.each([
    ["the home", () => import("@/app/(site)/page"), DEFAULTS.home.faq.items],
    ["The Science", () => import("@/app/(site)/science/page"), DEFAULTS.process.faq.items],
    ["Solutions", () => import("@/app/(site)/solutions/page"), DEFAULTS.solutions.faq.items],
  ] as const)("%s carries its questions as a FAQPage, and shows every one", async (_name, load, items) => {
    const { default: Page } = await load();
    const { container } = render(await Page());
    expect(ld(container)).toContainEqual(faqLd([...items]));
    for (const { q } of items) expect(container).toHaveTextContent(plain(q));
  });
});

describe("/teamq", () => {
  it("names the tool as a demonstration, never as the visitor's TeamQ score", async () => {
    const { default: Page } = await import("@/app/(site)/teamq/page");
    const { container } = render(await Page());
    expect(container).toHaveTextContent(DEFAULTS.teamq.tool.title);
    expect(container.textContent).not.toMatch(/your TeamQ score/i);
    expect(container.querySelector("#tool")).not.toBeNull();
  });
});

describe("the legal pages", () => {
  it.each([
    ["/privacy", () => import("@/app/(site)/privacy/page"), DEFAULTS.legal.privacy],
    ["/terms", () => import("@/app/(site)/terms/page"), DEFAULTS.legal.terms],
    ["/cookies", () => import("@/app/(site)/cookies/page"), DEFAULTS.legal.cookies],
  ] as const)("%s shows the policy's date and its first heading", async (_path, load, policy) => {
    const { default: Page } = await load();
    const { container } = render(await Page());
    expect(container).toHaveTextContent(`${DEFAULTS.legal.labels.updated} ${policy.updated}`);
    const first = policy.body.match(/^## (.+)$/m)?.[1];
    expect(first).toBeTruthy();
    expect([...container.querySelectorAll("h2")].map(textOf)).toContain(first);
  });

  it("only the cookie policy carries the button that opens the cookie settings", async () => {
    const cookies = render(await (await import("@/app/(site)/cookies/page")).default());
    const button = cookies.container.querySelector("button[data-cookie-settings]");
    expect(textOf(button)).toBe(DEFAULTS.legal.cookies.settings);
    cookies.unmount();
    const privacy = render(await (await import("@/app/(site)/privacy/page")).default());
    expect(privacy.container.querySelector("[data-cookie-settings]")).toBeNull();
  });
});

describe(LANDING_CARDS.path, () => {
  const load = () => import("@/app/(site)/l/metaphor-cards/page");

  it("renders the deck with the admin's head and the cards in the code", async () => {
    const { default: Page } = await load();
    const { container } = render(await Page());
    expect(textOf(container.querySelector("h2"))).toBe(DEFAULTS.global.deck.title);
    expect(container).toHaveTextContent(DEFAULTS.global.deck.kicker);
    expect(container.querySelector(`#${SECTIONS.find((s) => s.id === "cards")!.id}`)).not.toBeNull();
    expect(defaultCards().length).toBeGreaterThan(0);
  });

  it("is canonical at its own path and asks crawlers to stay out", async () => {
    const { metadata } = await load();
    expect(metadata).toEqual({
      ...pageMeta({ title: LANDING_CARDS.name, description: metadata.description ?? "", path: LANDING_CARDS.path }),
      robots: { index: false, follow: false },
    });
    expect(metadata.description).toBeTruthy();
  });

  // The page has no h1: its only heading is the section head's h2
  // (src/app/layout/sections.tsx:260, used by
  // src/app/(site)/l/metaphor-cards/page.tsx:27). Every other public page
  // has exactly one. Kept failing-on-purpose until the page gets one.
  it.fails("has exactly one h1", async () => {
    const { default: Page } = await load();
    const { container } = render(await Page());
    expect(container.querySelectorAll("h1")).toHaveLength(1);
  });
});
