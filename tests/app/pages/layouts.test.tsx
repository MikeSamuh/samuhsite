import "./_mocks";
import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { nav } from "../../setup/dom";
import NotFound, { metadata as notFoundMetadata } from "@/app/not-found";
import SiteLayout from "@/app/(site)/layout";
import { DEFAULTS } from "@/lib/content/defaults";
import { savePageContent } from "@/lib/content/content";
import { organizationLd, SITE_NAME, SITE_URL, TAGLINE, websiteLd } from "@/lib/seo";
import { CAREERS_PATH, ROUTES, TEAMQ_PATH } from "@/lib/site";
import { hrefsIn, textOf } from "./_kit";

/** The root layout, the public shell's layout and the 404. */

const FONTS = vi.hoisted(() => ["Marcellus", "Inter", "Gilda_Display", "IBM_Plex_Mono"] as const);

vi.mock("next/font/google", () => Object.fromEntries(FONTS.map((name) => [name, (opts: { variable: string }) => ({ variable: `font-${name}`, className: `font-${name}`, asked: opts })])));
vi.mock("@vercel/analytics/next", () => ({ Analytics: () => <span data-testid="vercel-analytics" /> }));

const ld = (root: ParentNode) => [...root.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? "null") as unknown);
const asJson = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;

describe("the root layout", () => {
  const load = () => import("@/app/layout");

  it("is an English document whose body carries the four font variables, around the page", async () => {
    const { default: RootLayout } = await load();
    const html = renderToStaticMarkup(await RootLayout({ children: <main id="page">the page</main> }));
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.documentElement.getAttribute("lang")).toBe("en");
    expect(doc.body.className.split(" ").sort()).toEqual(FONTS.map((name) => `font-${name}`).sort());
    expect(textOf(doc.querySelector("#page"))).toBe("the page");
    expect(doc.querySelector('[data-testid="vercel-analytics"]')).not.toBeNull();
  });

  it("loads no tag outside production: nothing is set before the visitor answers", async () => {
    const { default: RootLayout } = await load();
    const html = renderToStaticMarkup(await RootLayout({ children: null }));
    expect(html).not.toContain("googletagmanager");
    expect(html).not.toContain("fbevents");
  });

  it("sets the site's base URL, the title template and the default title", async () => {
    const { metadata } = await load();
    expect(metadata.metadataBase).toEqual(new URL(SITE_URL));
    expect(metadata.title).toEqual({ default: `${SITE_NAME} · ${TAGLINE}`, template: `%s · ${SITE_NAME}` });
    expect(metadata.applicationName).toBe(SITE_NAME);
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.description).toBeTruthy();
    expect(metadata.description).not.toContain("\u2014");
  });

  it("carries Search Console's tag only when its value is set", async () => {
    delete process.env.GOOGLE_SITE_VERIFICATION;
    vi.resetModules();
    expect((await load()).metadata.verification).toBeUndefined();
    process.env.GOOGLE_SITE_VERIFICATION = "a-test-value";
    vi.resetModules();
    expect((await load()).metadata.verification).toEqual({ google: "a-test-value" });
  });
});

describe("the public layout", () => {
  it("wraps the page in the shell: the nav, the page, then the footer", async () => {
    const { container } = render(await SiteLayout({ children: <main id="page">the page</main> }));
    const header = container.querySelector("header")!;
    const page = container.querySelector("#page")!;
    const footer = container.querySelector("footer")!;
    expect(header.compareDocumentPosition(page) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(page.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
  });

  it("publishes the organisation and the website as structured data, once each", async () => {
    const { container } = render(await SiteLayout({ children: null }));
    expect(ld(container)).toEqual([asJson(organizationLd(DEFAULTS.global)), asJson(websiteLd())]);
  });

  it("links every route from the nav or the footer, with careers, TeamQ and the policies", async () => {
    const { container } = render(await SiteLayout({ children: null }));
    const links = new Set(hrefsIn(container));
    for (const path of [...Object.values(ROUTES), CAREERS_PATH, TEAMQ_PATH, "/privacy", "/terms", "/cookies"]) expect(links, path).toContain(path);
  });

  it("marks the page the visitor is on as the current one in the nav", async () => {
    nav.pathname = ROUTES.solutions;
    render(await SiteLayout({ children: null }));
    const primary = screen.getByRole("navigation", { name: "Primary" });
    const current = [...primary.querySelectorAll('[aria-current="page"]')].map((a) => a.getAttribute("href"));
    expect(current).toEqual([ROUTES.solutions]);
  });

  it("shows the admin's site-wide words once they are saved", async () => {
    const about = "A line about the firm, from the admin.";
    await savePageContent("global", { footer: { about } }, "test@samuh.org");
    const { container } = render(await SiteLayout({ children: null }));
    expect(container.querySelector("footer")).toHaveTextContent(about);
    // and the saved line is the organisation's description in the data
    expect(ld(container)[0]).toMatchObject({ description: about });
  });
});

describe("the 404", () => {
  it("renders in the shell with one h1 and the defaults' words", async () => {
    const { container } = render(await NotFound());
    const nf = DEFAULTS.global.notFound;
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(textOf(h1[0])).toBe(nf.title);
    expect(container).toHaveTextContent(nf.kicker);
    expect(container).toHaveTextContent(nf.lede);
    expect(container.querySelector("header")).not.toBeNull();
    expect(container.querySelector("footer")).not.toBeNull();
  });

  it("offers the home, Insights and Contact, each a real link to its route", async () => {
    const { container } = render(await NotFound());
    const nf = DEFAULTS.global.notFound;
    const row = container.querySelector(".L-page-head .cta-row")!;
    expect([...row.querySelectorAll("a")].map((a) => [a.getAttribute("href"), textOf(a).replace(/\s*→$/, "")])).toEqual([
      [ROUTES.home, nf.home],
      [ROUTES.insights, nf.insights],
      [ROUTES.contact, nf.contact],
    ]);
  });

  it("is titled and kept out of the index", () => {
    expect(notFoundMetadata.title).toBeTruthy();
    expect(notFoundMetadata.robots).toEqual({ index: false });
  });
});
