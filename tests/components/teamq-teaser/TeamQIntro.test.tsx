import "../css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TeamQIntro } from "@/components/teamq-teaser/TeamQIntro";
import { TEAM_SIZE } from "@/components/teamq-teaser/model";
import { DEFAULTS } from "@/lib/content/defaults";

const c = DEFAULTS.teamq;
// a made-up score for the frozen copy: the page passes the server's own
const baseline = { mhq: 61.2, days: 16.4 };
const view = (content = c) => render(<TeamQIntro baseline={baseline} c={content} ask={<form aria-label="The ask" />} />);

describe("TeamQIntro", () => {
  it("heads the page with one h1 and its eyebrow", () => {
    view();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: c.head.title })).toBeInTheDocument();
    expect(screen.getByText(c.head.eyebrow, { selector: ".L-page-head .eyebrow" })).toBeInTheDocument();
  });

  it("puts the ask it is given right under the heading, before the link down to the tool", () => {
    const { container } = view();
    const head = container.querySelector(".teaser-intro .L-wrap") as HTMLElement;
    const form = screen.getByRole("form", { name: "The ask" });
    const skip = screen.getByRole("link", { name: new RegExp(c.head.ctaSecondary) });
    expect(head).toContainElement(form);
    expect(skip).toHaveAttribute("href", "#tool");
    expect(form.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("says what TeamQ is, with the demo team's size filled in", () => {
    view();
    expect(screen.getByRole("heading", { level: 2, name: c.what.title })).toBeInTheDocument();
    expect(screen.getByText(c.what.kicker, { selector: ".guide-part .eyebrow" })).toBeInTheDocument();
    expect(screen.getByText(c.what.p1)).toBeInTheDocument();
    expect(screen.getByText(c.what.p2)).toBeInTheDocument();
    const p3 = c.what.p3.replace("{teamSize}", String(TEAM_SIZE));
    expect(p3).not.toContain("{");
    expect(screen.getByText(p3)).toBeInTheDocument();
  });

  it("tours the tool in four steps, with the content's words in order", () => {
    const { container } = view();
    const tour = Array.from(container.querySelectorAll(".tour-step"));
    expect(tour).toHaveLength(4);
    tour.forEach((step, i) => {
      const item = c.tour.items[i];
      expect(step.querySelector(".eyebrow")?.textContent).toBe(item.kicker);
      expect(step.querySelector("h2")?.textContent).toBe(item.title);
      expect(step.querySelector(".tour-text")?.textContent).toBe(item.text);
    });
  });

  it("keeps four steps, the missing ones blank, when the content has fewer", () => {
    const { container } = view({ ...c, tour: { items: c.tour.items.slice(0, 2) } });
    const titles = Array.from(container.querySelectorAll(".tour-step h2")).map((h) => h.textContent);
    expect(titles).toEqual([c.tour.items[0].title, c.tour.items[1].title, "", ""]);
  });

  it("shows the baseline it is given in the tour's frozen copy", () => {
    const { container } = view();
    expect(container.querySelector(".tour-exhibit .teaser-days")?.textContent).toBe(baseline.days.toFixed(1));
    expect(container.querySelector(".tour-exhibit .gauge-value")?.textContent).toBe(baseline.mhq.toFixed(1));
  });

  it("uses the default words when it is given none", () => {
    render(<TeamQIntro baseline={baseline} ask={null} />);
    expect(screen.getByRole("heading", { level: 1, name: DEFAULTS.teamq.head.title })).toBeInTheDocument();
  });

  it("does not call the demo's figures a TeamQ score, or validated", () => {
    const { container } = view();
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
  });
});
