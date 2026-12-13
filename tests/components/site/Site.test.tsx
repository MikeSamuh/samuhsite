import "../css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteHome, SitePage } from "@/components/site/Site";
import type { HomeTeamQProps } from "@/components/teamq-teaser/HomeTeamQ";
import { DEFAULTS } from "@/lib/content/defaults";
import { OFF } from "@/lib/layout";
import { SITE } from "@/lib/site";

// The sections and the pages are the app's own, tested with it. Here they
// are stand-ins that show what Site hands them.
vi.mock("@/app/layout/sections", () => ({
  Section: (props: { def: { id: string }; variant: string; copy?: { cards?: unknown[] }; demo?: unknown; content?: unknown }) => (
    <section data-testid="section" data-id={props.def.id} data-variant={props.variant} data-cards={props.copy?.cards?.length ?? ""} data-demo={props.demo ? "yes" : "no"} data-content={props.content ? "given" : "none"} />
  ),
}));
vi.mock("@/app/layout/pages", () => ({
  Page: (props: { id: string; figures?: boolean; content?: unknown }) => <div data-testid="page" data-id={props.id} data-figures={String(props.figures)} data-content={props.content ? "given" : "none"} />,
}));
vi.mock("@/components/teamq-teaser/HomeTeamQ", () => ({
  HomeTeamQ: () => <section data-testid="home-teamq" />,
}));

/** the home's sections as SITE sets them out: its order, less the ones a variant or a copy flag turns off */
const expected = (SITE.order ?? []).filter((id) => SITE.layout.sections[id] !== `${id}-${OFF}` && !(id === "meaning" && SITE.copy?.thesisWithMeaning));

const teamq: HomeTeamQProps = {
  baseline: { mhq: 1, days: 1 },
  answer: { mhq: 2, days: 2, values: {}, levers: [] },
  tool: DEFAULTS.home.tool,
  box: DEFAULTS.start.form,
};

describe("SiteHome", () => {
  it("renders the sections SITE names, in SITE's order, each in its variant", () => {
    render(<SiteHome />);
    const sections = screen.getAllByTestId("section");
    expect(sections.map((s) => s.getAttribute("data-id"))).toEqual(expected);
    for (const s of sections) {
      const id = s.getAttribute("data-id") as keyof typeof SITE.layout.sections;
      expect(s).toHaveAttribute("data-variant", SITE.layout.sections[id]);
    }
  });

  it("hands every section SITE's own cards, or the admin's deck when there is one", () => {
    const { unmount } = render(<SiteHome />);
    for (const s of screen.getAllByTestId("section")) expect(s).toHaveAttribute("data-cards", String(SITE.copy?.cards?.length ?? ""));
    unmount();
    render(<SiteHome cards={[["a", "b", "/c.png"], ["d", "e", "/f.png"], ["g", "h", "/i.png"]]} />);
    for (const s of screen.getAllByTestId("section")) expect(s).toHaveAttribute("data-cards", "3");
  });

  it("passes the admin's words on to every section", () => {
    render(<SiteHome content={{ home: DEFAULTS.home, global: DEFAULTS.global }} />);
    for (const s of screen.getAllByTestId("section")) expect(s).toHaveAttribute("data-content", "given");
  });

  it("gives the demo's numbers to the tool section alone", () => {
    render(<SiteHome demo={{ baseline: { mhq: 1, days: 1 }, answer: { values: {}, levers: [], score: { mhq: 2, days: 2 } } }} />);
    for (const s of screen.getAllByTestId("section")) expect(s).toHaveAttribute("data-demo", s.getAttribute("data-id") === "tool" ? "yes" : "no");
  });

  it("puts the whole TeamQ tool in the tool section's place, where the home has that section", () => {
    render(<SiteHome teamq={teamq} />);
    const hasTool = expected.includes("tool");
    expect(screen.queryAllByTestId("home-teamq")).toHaveLength(hasTool ? 1 : 0);
    expect(screen.getAllByTestId("section").map((s) => s.getAttribute("data-id"))).toEqual(expected.filter((id) => id !== "tool"));
  });
});

describe("SitePage", () => {
  it("renders the page asked for, with SITE's figures flag", () => {
    render(<SitePage id="about" />);
    const page = screen.getByTestId("page");
    expect(page).toHaveAttribute("data-id", "about");
    expect(page).toHaveAttribute("data-figures", String(SITE.figures));
    expect(page).toHaveAttribute("data-content", "none");
  });

  it("passes the admin's words on", () => {
    render(<SitePage id="contact" content={{ contact: DEFAULTS.contact }} />);
    expect(screen.getByTestId("page")).toHaveAttribute("data-content", "given");
  });
});
