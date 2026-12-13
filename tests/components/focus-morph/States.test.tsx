import { act, render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { States } from "@/components/focus-morph/States";
import { DEFAULTS } from "@/lib/content/defaults";
import { media } from "../../setup/dom";
import { layout } from "../helpers";

const c = DEFAULTS.home.states;
const TRACK = 10000;

/** the section as the page sets it: a tall track, its content pinned in it */
function view(content = c) {
  return render(
    <section className="L-sec">
      <div className="L-wrap">
        <States c={content} />
      </div>
    </section>,
  );
}
/** the track's box with the pinned content this share of the way through */
const at = (p: number) => layout(".L-sec", { top: -p * TRACK, height: TRACK });

const shapes = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(".L-state-move"));
const quotes = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(".L-states-quotes p"));
/** the scale a shape is drawn at */
const scale = (el: HTMLElement) => Number(/scale\(([\d.]+)\)/.exec(el.style.transform)?.[1]);
const on = (els: HTMLElement[]) => els.map((el) => el.hasAttribute("data-on"));
const hidden = (els: HTMLElement[]) => els.map((el) => el.getAttribute("aria-hidden") === "true");

function scrollTo(box: { top: number }, p: number) {
  box.top = -p * TRACK;
  act(() => { window.dispatchEvent(new Event("scroll")); });
}

describe("States", () => {
  it("renders each state's headline in a shape and its quote in quotation marks", () => {
    at(0);
    const { container } = view();
    expect(shapes(container).map((s) => s.querySelector("h3")?.textContent)).toEqual(c.items.slice(0, 3).map((it) => it.name));
    expect(quotes(container).map((q) => q.textContent)).toEqual(c.items.slice(0, 3).map((it) => `“${it.quote}”`));
  });

  it("draws each outline as a closed path and hides the drawing from assistive technology", () => {
    at(0);
    const { container } = view();
    for (const s of shapes(container)) {
      expect(s.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(s.querySelector("path")?.getAttribute("d")).toMatch(/^M.*Z$/);
    }
  });

  it("shows no more than three states", () => {
    at(0);
    const { container } = view({ ...c, items: [...c.items, { name: "A fourth", quote: "One too many." }] });
    expect(shapes(container)).toHaveLength(3);
    expect(container).not.toHaveTextContent("A fourth");
  });

  it("starts on the first: its headline and quote are the ones on, and the others are hidden from assistive technology", () => {
    at(0);
    const { container } = view();
    expect(on(shapes(container))).toEqual([true, false, false]);
    expect(on(quotes(container))).toEqual([true, false, false]);
    expect(hidden(shapes(container))).toEqual([false, true, true]);
    expect(hidden(quotes(container))).toEqual([false, true, true]);
  });

  it("stays on the first when the section is not a tall track", () => {
    layout(".L-sec", { top: -500, height: 0 });
    const { container } = view();
    expect(on(shapes(container))).toEqual([true, false, false]);
  });

  it.each([
    [0.35, 1],
    [0.7, 2],
    [1, 2],
  ])("opens on the state the scroll has reached: %f of the way through, state %i", (p, turn) => {
    at(p);
    const { container } = view();
    const want = [0, 1, 2].map((i) => i === turn);
    expect(on(shapes(container))).toEqual(want);
    expect(on(quotes(container))).toEqual(want);
    expect(hidden(quotes(container))).toEqual(want.map((w) => !w));
  });

  it("places and sizes the shapes: the one whose turn it is in front at full size, the others small", () => {
    at(0);
    const { container } = view();
    const [a, b, d] = shapes(container);
    expect(scale(a)).toBe(1);
    expect(a.style.zIndex).toBe("2");
    expect(scale(b)).toBe(0.3);
    expect(scale(d)).toBe(0.24);
    expect(b.style.zIndex).toBe("1");
    expect(a.querySelector("h3")?.style.opacity).toBe("1");
    expect(b.querySelector("h3")?.style.opacity).toBe("0");
  });

  it("changes turn as the page scrolls, at once under reduced motion", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const box = at(0);
    const { container } = view();
    scrollTo(box, 0.35);
    await waitFor(() => expect(on(quotes(container))).toEqual([false, true, false]));
    expect(scale(shapes(container)[1])).toBe(1);
    scrollTo(box, 0.7);
    await waitFor(() => expect(on(quotes(container))).toEqual([false, false, true]));
    scrollTo(box, 0);
    await waitFor(() => expect(on(quotes(container))).toEqual([true, false, false]));
  });

  it("glides to the turn the scroll reached when motion is allowed", async () => {
    const box = at(0);
    const { container } = view();
    scrollTo(box, 0.7);
    await waitFor(() => expect(on(quotes(container))).toEqual([false, false, true]), { timeout: 4000 });
  });

  it("does not merge into a circle when the circles section does not follow it", () => {
    at(0.95);
    const { container } = view();
    expect(container.querySelector(".L-states")).not.toHaveAttribute("data-merged");
    expect(container.querySelector<HTMLElement>(".L-wrap")?.style.getPropertyValue("--m")).toBe("0.0000");
  });

  it("merges, and takes its words away, when the circles section follows it", () => {
    at(0.95);
    const { container } = render(
      <div>
        <section className="L-sec">
          <div className="L-wrap"><States c={c} /></div>
        </section>
        <section className="L-s-circles" data-v="morph">
          <div className="L-wrap"><svg className="L-c-svg" /></div>
        </section>
      </div>,
    );
    expect(container.querySelector(".L-states")).toHaveAttribute("data-merged", "true");
    expect(on(quotes(container))).toEqual([false, false, false]);
    expect(hidden(quotes(container))).toEqual([true, true, true]);
    expect(hidden(shapes(container))).toEqual([true, true, true]);
  });

  it("takes its listeners and its marks off the page when it goes", () => {
    at(0.2);
    const { container, unmount } = view();
    const stage = container.querySelector<HTMLElement>(".L-wrap");
    expect(stage?.style.getPropertyValue("--m")).toBe("0.0000");
    unmount();
    expect(stage?.style.getPropertyValue("--m")).toBe("");
    expect(() => act(() => { window.dispatchEvent(new Event("scroll")); })).not.toThrow();
  });

  it("renders nothing to turn through with no states", () => {
    at(0);
    const { container } = view({ ...c, items: [] });
    expect(shapes(container)).toHaveLength(0);
    expect(quotes(container)).toHaveLength(0);
  });
});
