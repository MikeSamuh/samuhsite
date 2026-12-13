import "../css";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToolTour, type TourStep } from "@/components/teamq-teaser/ToolTour";
import { BASELINE, FACTORS, GROUP_LABELS, LIFESTYLE_HINTS } from "@/components/teamq-teaser/model";
import { layout } from "../helpers";

// a made-up score for the frozen copy: the page passes the server's own
const baseline = { mhq: 61.2, days: 16.4 };
const steps: TourStep[] = [
  { lit: "days", kicker: "Kicker one", title: "Title one", text: "Text one." },
  { lit: "mhq", kicker: "Kicker two", title: "Title two", text: "Text two." },
  { lit: "work", kicker: "Kicker three", title: "Title three", text: "Text three." },
  { lit: "life", kicker: "Kicker four", title: "Title four", text: "Text four." },
];
const environment = FACTORS.filter((f) => f.group === "environment");
const lifestyle = FACTORS.filter((f) => f.group === "lifestyle");

const active = (root: HTMLElement) => Array.from(root.querySelectorAll(".tour-step")).map((s) => s.hasAttribute("data-active"));
/** which parts of the frozen tool are dimmed, in the order days, capacity, work, lifestyle */
const dimmed = (root: HTMLElement) => [".teaser-headline", ".teaser-capacity", ".tour-group:not(.tour-group-life)", ".tour-group-life"].map((s) => root.querySelector(s)?.hasAttribute("data-dim"));
/** the track is 5 screens tall: 4 screens of scroll, one for each step */
const track = () => layout(".tour", { top: 0, height: window.innerHeight * 5 });
function scrollTo(box: { top: number }, screens: number) {
  box.top = -screens * window.innerHeight;
  act(() => { window.dispatchEvent(new Event("scroll")); });
}

describe("ToolTour", () => {
  it("renders every step's kicker, title, text and place in the count", () => {
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(steps.map((s) => s.title));
    for (const s of steps) {
      expect(screen.getByText(s.kicker)).toBeInTheDocument();
      expect(screen.getByText(s.text)).toBeInTheDocument();
    }
    expect(Array.from(container.querySelectorAll(".tour-count")).map((c) => c.textContent)).toEqual(steps.map((_, i) => `${i + 1} of ${steps.length}`));
    expect(container.querySelector<HTMLElement>(".tour")?.style.getPropertyValue("--tour-steps")).toBe(String(steps.length));
  });

  it("starts on the first step, with the productive days lit and the rest dimmed", () => {
    track();
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    expect(active(container)).toEqual([true, false, false, false]);
    expect(dimmed(container)).toEqual([false, true, true, true]);
  });

  it.each([
    [0.5, 0],
    [1.2, 1],
    [2.5, 2],
    [3.9, 3],
  ])("after %f screens of scroll, step %i is the one showing and its part the one lit", (screens, index) => {
    const box = track();
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    scrollTo(box, screens);
    expect(active(container)).toEqual(steps.map((_, i) => i === index));
    expect(dimmed(container)).toEqual(steps.map((_, i) => i !== index));
  });

  it("holds on the last step past the end of the track, and on the first above it", () => {
    const box = track();
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    scrollTo(box, 9);
    expect(active(container)).toEqual([false, false, false, true]);
    scrollTo(box, -2);
    expect(active(container)).toEqual([true, false, false, false]);
  });

  it("picks the step again on a resize", () => {
    const box = track();
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    box.top = -2.5 * window.innerHeight;
    act(() => { window.dispatchEvent(new Event("resize")); });
    expect(active(container)).toEqual([false, false, true, false]);
  });

  it("stays on the first step when the track is no taller than the screen", () => {
    const box = layout(".tour", { top: 0, height: window.innerHeight });
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    scrollTo(box, 3);
    expect(active(container)).toEqual([true, false, false, false]);
  });

  it("stops listening when it leaves the page", () => {
    const box = track();
    const { unmount } = render(<ToolTour baseline={baseline} steps={steps} />);
    unmount();
    expect(() => scrollTo(box, 2)).not.toThrow();
  });

  it("shows a frozen copy of the tool, hidden from assistive technology and out of the tab order", () => {
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    const exhibit = container.querySelector(".tour-exhibit");
    expect(exhibit).toHaveAttribute("aria-hidden", "true");
    const sliders = Array.from(container.querySelectorAll<HTMLInputElement>("input[type=range]"));
    for (const s of sliders) {
      expect(s).toHaveAttribute("tabindex", "-1");
      expect(s).toHaveAttribute("readonly");
    }
    expect(screen.queryAllByRole("slider")).toHaveLength(0);
  });

  it("freezes the first four work factors and both lifestyle factors at the baseline, and counts the rest", () => {
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    const shown = [...environment.slice(0, 4), ...lifestyle];
    expect(Array.from(container.querySelectorAll(".guide-exhibit-label")).map((l) => l.textContent)).toEqual(shown.map((f) => f.label));
    expect(Array.from(container.querySelectorAll<HTMLInputElement>("input[type=range]")).map((i) => Number(i.value))).toEqual(shown.map((f) => BASELINE[f.id]));
    expect(container.querySelector(".tour-more")?.textContent).toBe(`and ${environment.length - 4} more`);
    expect(Array.from(container.querySelectorAll(".tour-legend")).map((l) => l.textContent)).toEqual([GROUP_LABELS.environment, GROUP_LABELS.lifestyle]);
    for (const f of lifestyle) expect(container).toHaveTextContent(LIFESTYLE_HINTS[f.id]);
  });

  it("shows the baseline it is given, to one decimal place, with no change", () => {
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    expect(container.querySelector(".teaser-days")?.textContent).toBe(baseline.days.toFixed(1));
    expect(container.querySelector(".gauge-value")?.textContent).toBe(baseline.mhq.toFixed(1));
    expect(Array.from(container.querySelectorAll(".teaser-delta")).map((d) => d.textContent)).toEqual(["no change", "no change"]);
  });

  it("does not call the figures a TeamQ score, or validated", () => {
    const { container } = render(<ToolTour baseline={baseline} steps={steps} />);
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
  });
});
