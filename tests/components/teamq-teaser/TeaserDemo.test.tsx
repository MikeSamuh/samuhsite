import "../css";
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TeaserDemo, type DemoAnswer } from "@/components/teamq-teaser/TeaserDemo";
import { BASELINE, DEMO_CAP, FACTORS, TEAM_SIZE } from "@/components/teamq-teaser/model";
import { media } from "../../setup/dom";

// Made-up scores: the page passes what the server's model returns.
const baseline = { mhq: 61.2, days: 16.4 };
const moved = [FACTORS[0], FACTORS[7], FACTORS[8]];
const answer: DemoAnswer = {
  values: { ...BASELINE, ...Object.fromEntries(moved.map((f) => [f.id, DEMO_CAP])) },
  levers: moved.map((f) => ({ id: f.id, label: f.label, value: DEMO_CAP })),
  score: { mhq: 68.9, days: 17.5 },
};
const SAID = `A demonstration team of ${TEAM_SIZE}. Moving ${moved[0].label} to ${DEMO_CAP}, ${moved[1].label} to ${DEMO_CAP} and ${moved[2].label} to ${DEMO_CAP} takes them from ${baseline.days.toFixed(1)} to ${answer.score.days.toFixed(1)} productive days a month.`;

// The setup's IntersectionObserver never reports. This one lets a test
// say the demo has come into view or left it.
type Entry = Pick<IntersectionObserverEntry, "isIntersecting">;
let seen: { cb: (entries: Entry[]) => void; options?: IntersectionObserverInit; el?: Element } | undefined;
class Seen {
  constructor(cb: (entries: Entry[]) => void, options?: IntersectionObserverInit) { seen = { cb, options }; }
  observe(el: Element) { if (seen) seen.el = el; }
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
const inView = (on: boolean) => act(() => seen?.cb([{ isIntersecting: on }]));

beforeEach(() => {
  seen = undefined;
  vi.stubGlobal("IntersectionObserver", Seen);
});

const bars = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(".demo-bar"));
const movedBars = (root: HTMLElement) => bars(root).map((b) => b.getAttribute("data-moved") === "true");
const barValues = (root: HTMLElement) => bars(root).map((b) => Number(b.querySelector(".demo-bar-value")?.textContent));
const days = (root: HTMLElement) => root.querySelector(".teaser-days")?.textContent;
const deltas = (root: HTMLElement) => Array.from(root.querySelectorAll(".teaser-delta")).map((d) => d.textContent);
const still = FACTORS.filter((f) => !moved.includes(f));

describe("TeaserDemo: what it says", () => {
  it("says the whole demonstration once in words, for a screen reader", () => {
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(container.querySelector(".demo-sr")?.textContent?.replace(/\s+/g, " ").trim()).toBe(SAID);
  });

  it("hides the moving bars and the rolling readout from assistive technology", () => {
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(container.querySelector(".demo-bars-wrap")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".demo-readout")).toHaveAttribute("aria-hidden", "true");
  });

  it("draws a bar for every factor: the ones that move first, the rest after in their own order", () => {
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(bars(container).map((b) => b.querySelector(".demo-bar-label")?.textContent)).toEqual([...moved, ...still].map((f) => f.label));
  });

  it("leaves out a lever the model does not have a factor for", () => {
    const odd: DemoAnswer = { ...answer, levers: [...answer.levers, { id: "not_a_factor", label: "Nothing", value: 9 }] };
    const { container } = render(<TeaserDemo baseline={baseline} answer={odd} />);
    expect(bars(container)).toHaveLength(FACTORS.length);
    expect(container.querySelector(".demo-bars")).not.toHaveTextContent("Nothing");
  });

  it("does not call the figures a TeamQ score, or validated", () => {
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
  });
});

describe("TeaserDemo: before it is seen", () => {
  it("rests at the baseline: no bar moved, the baseline's figures, no change", () => {
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(movedBars(container)).toEqual(FACTORS.map(() => false));
    expect(barValues(container)).toEqual([...moved, ...still].map((f) => BASELINE[f.id]));
    expect(days(container)).toBe(baseline.days.toFixed(1));
    expect(container.querySelector(".gauge-value")?.textContent).toBe(baseline.mhq.toFixed(1));
    expect(deltas(container)).toEqual(["no change", "no change"]);
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "false");
  });

  it("watches itself, and waits until two fifths of it are in view", () => {
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(seen?.el).toBe(container.querySelector(".teaser-demo"));
    expect(seen?.options).toEqual({ threshold: 0.4 });
  });

  it("does not start while it is out of view", () => {
    vi.useFakeTimers();
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(movedBars(container)).toEqual(FACTORS.map(() => false));
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "false");
  });
});

describe("TeaserDemo: the loop", () => {
  // the timeline, read off the source: 400 ms in, 800 ms a bar, the readout
  // rolls for 900 and holds 500, then 500 to reset
  it("moves the three bars one after another, then lands the readout on the model's answer", () => {
    vi.useFakeTimers();
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    inView(true);
    act(() => { vi.advanceTimersByTime(399); });
    expect(movedBars(container).filter(Boolean)).toHaveLength(0);

    act(() => { vi.advanceTimersByTime(1); });
    expect(movedBars(container).slice(0, 3)).toEqual([true, false, false]);
    expect(barValues(container)[0]).toBe(DEMO_CAP);
    expect(barValues(container)[1]).toBe(BASELINE[moved[1].id]);

    act(() => { vi.advanceTimersByTime(800); });
    expect(movedBars(container).slice(0, 3)).toEqual([true, true, false]);
    act(() => { vi.advanceTimersByTime(800); });
    expect(movedBars(container).slice(0, 3)).toEqual([true, true, true]);
    expect(movedBars(container).slice(3)).toEqual(still.map(() => false));
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "false");
    expect(deltas(container)).toEqual(["no change", "no change"]);

    act(() => { vi.advanceTimersByTime(800); });
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "true");
    expect(deltas(container)).toEqual([`+${(answer.score.days - baseline.days).toFixed(1)} days`, `+${(answer.score.mhq - baseline.mhq).toFixed(1)}`]);
  });

  it("rolls the figures to the answer, then goes back to the baseline and starts again", () => {
    vi.useFakeTimers();
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    inView(true);
    act(() => { vi.advanceTimersByTime(400 + 800 * 3); });
    // the roll runs on animation frames for 900 ms
    act(() => { vi.advanceTimersByTime(1000); });
    expect(days(container)).toBe(answer.score.days.toFixed(1));
    expect(container.querySelector(".gauge-value")?.textContent).toBe(answer.score.mhq.toFixed(1));

    act(() => { vi.advanceTimersByTime(400); });
    expect(movedBars(container).filter(Boolean)).toHaveLength(0);
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "false");
    expect(deltas(container)).toEqual(["no change", "no change"]);

    // 500 to reset, then 400 in: the first bar moves again
    act(() => { vi.advanceTimersByTime(500); });
    act(() => { vi.advanceTimersByTime(400); });
    expect(movedBars(container).slice(0, 3)).toEqual([true, false, false]);
  });

  it("goes back to the baseline and stops when it leaves the view", () => {
    vi.useFakeTimers();
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    inView(true);
    act(() => { vi.advanceTimersByTime(400 + 800 * 3); });
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "true");
    inView(false);
    expect(movedBars(container).filter(Boolean)).toHaveLength(0);
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "false");
    act(() => { vi.advanceTimersByTime(10000); });
    expect(movedBars(container).filter(Boolean)).toHaveLength(0);
  });

  it("says a fall as a fall, with a minus sign", () => {
    vi.useFakeTimers();
    const worse: DemoAnswer = { ...answer, score: { mhq: baseline.mhq - 2.5, days: baseline.days - 0.3 } };
    const { container } = render(<TeaserDemo baseline={baseline} answer={worse} />);
    inView(true);
    act(() => { vi.advanceTimersByTime(400 + 800 * 3); });
    expect(deltas(container)).toEqual(["−0.3 days", "−2.5"]);
  });

  it("calls a change under 0.05 no change", () => {
    vi.useFakeTimers();
    const same: DemoAnswer = { ...answer, score: { mhq: baseline.mhq + 0.04, days: baseline.days - 0.04 } };
    const { container } = render(<TeaserDemo baseline={baseline} answer={same} />);
    inView(true);
    act(() => { vi.advanceTimersByTime(400 + 800 * 3); });
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "true");
    expect(deltas(container)).toEqual(["no change", "no change"]);
  });
});

describe("TeaserDemo: reduced motion", () => {
  it("shows the end state at once and stays there, in view or not", () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    vi.useFakeTimers();
    const { container } = render(<TeaserDemo baseline={baseline} answer={answer} />);
    expect(movedBars(container).slice(0, 3)).toEqual([true, true, true]);
    expect(barValues(container).slice(0, 3)).toEqual([DEMO_CAP, DEMO_CAP, DEMO_CAP]);
    expect(days(container)).toBe(answer.score.days.toFixed(1));
    expect(container.querySelector(".gauge-value")?.textContent).toBe(answer.score.mhq.toFixed(1));
    expect(container.querySelector(".demo-readout")).toHaveAttribute("data-landed", "true");
    act(() => { vi.advanceTimersByTime(10000); });
    expect(days(container)).toBe(answer.score.days.toFixed(1));
    expect(movedBars(container).slice(0, 3)).toEqual([true, true, true]);
  });
});
