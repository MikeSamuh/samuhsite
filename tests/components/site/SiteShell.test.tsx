import "../css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useGlobalWords } from "@/components/site/GlobalWords";
import { SiteShell } from "@/components/site/SiteShell";
import { DEFAULTS, type GlobalContent } from "@/lib/content/defaults";
import { lockedCombo } from "@/lib/layout";
import { ROUTES, SITE } from "@/lib/site";
import { nav } from "../../setup/dom";

// The nav and the footer are the sections' own, tested with them. Here
// they are stand-ins that show what the shell hands them.
vi.mock("@/app/layout/sections", () => ({
  Nav: (props: { page: string; menu: boolean; explore: boolean; links?: string[]; brand?: string; content?: GlobalContent }) => (
    <nav data-testid="nav" data-page={props.page} data-menu={String(props.menu)} data-links={(props.links ?? []).join(",")} data-brand={props.brand} data-content={props.content ? "given" : "none"} />
  ),
  Footer: (props: { content?: GlobalContent }) => <footer data-testid="footer" data-content={props.content ? "given" : "none"} />,
}));

function Words() {
  return <p data-testid="words">{useGlobalWords().forms.send}</p>;
}

describe("SiteShell", () => {
  it("renders the nav, the page and the footer, in that order", () => {
    const { container } = render(<SiteShell><main>The page</main></SiteShell>);
    const body = container.querySelector(".L-body");
    expect(Array.from(body?.children ?? []).map((el) => el.tagName)).toEqual(["NAV", "MAIN", "FOOTER"]);
    expect(screen.getByText("The page")).toBeInTheDocument();
  });

  it.each([
    ["/", "home"],
    [ROUTES.solutions, "solutions"],
    [`${ROUTES.insights}/some-post`, "insights"],
    [`${ROUTES.about}/`, "about"],
    ["/nowhere", "home"],
  ])("tells the nav which page %s is: %s", (path, page) => {
    nav.pathname = path;
    render(<SiteShell><main /></SiteShell>);
    expect(screen.getByTestId("nav")).toHaveAttribute("data-page", page);
  });

  it("hands the nav the site's own link order and brand", () => {
    render(<SiteShell><main /></SiteShell>);
    const el = screen.getByTestId("nav");
    expect(el).toHaveAttribute("data-links", (SITE.nav?.links ?? []).join(","));
    expect(el).toHaveAttribute("data-brand", String(SITE.nav?.brand));
    expect(el).toHaveAttribute("data-menu", String(SITE.layout.nav.id === "nav-menu"));
  });

  it("sets the locked style and the frame on the stage", () => {
    const { container } = render(<SiteShell><main /></SiteShell>);
    const stage = container.querySelector<HTMLElement>(".stage");
    expect(stage).toHaveAttribute("data-hover", lockedCombo(SITE.layout.bg).hover.id);
    expect(stage?.getAttribute("style")).toContain("--");
    const page = container.querySelector(".L-page");
    expect(page).toHaveAttribute("data-align", SITE.layout.align.id);
    expect(page).toHaveAttribute("data-nav", SITE.layout.nav.id);
    expect(page).toHaveAttribute("data-btn", SITE.layout.buttons.id);
  });

  it("gives the page the default words when the admin has none", () => {
    render(<SiteShell><Words /></SiteShell>);
    expect(screen.getByTestId("words")).toHaveTextContent(DEFAULTS.global.forms.send);
    expect(screen.getByTestId("nav")).toHaveAttribute("data-content", "none");
    expect(screen.getByTestId("footer")).toHaveAttribute("data-content", "none");
  });

  it("gives the page, the nav and the footer the admin's words", () => {
    const content: GlobalContent = { ...DEFAULTS.global, forms: { ...DEFAULTS.global.forms, send: "Post it" } };
    render(<SiteShell content={content}><Words /></SiteShell>);
    expect(screen.getByTestId("words")).toHaveTextContent("Post it");
    expect(screen.getByTestId("nav")).toHaveAttribute("data-content", "given");
    expect(screen.getByTestId("footer")).toHaveAttribute("data-content", "given");
  });
});
