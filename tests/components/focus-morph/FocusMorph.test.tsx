import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FocusMorph } from "@/components/focus-morph/FocusMorph";
import { DEFAULTS } from "@/lib/content/defaults";
import { RECOVERABLE, days, money, teamCost } from "@/lib/performance-tax";
import { ROUTES } from "@/lib/site";
import { media } from "../../setup/dom";
import { layout } from "../helpers";

const confetti = vi.hoisted(() => ({ burst: vi.fn<(scope: HTMLElement) => () => void>(), stop: vi.fn() }));
vi.mock("@/lib/confetti", () => ({ burstConfetti: confetti.burst }));

const words = DEFAULTS.home.focus;
const cta = { title: "See your *team*", label: "Let's talk" };
const TRACK = 10000;

// The beats, as shares of the pinned scroll, read off the source's spans:
// one circle, the individual in, the team in, the call-out, the sprint
// steps, the people at the toxic end, the dial at rest on thriving, the ask.
const AT = { start: 0, individual: 0.1, team: 0.2, callout: 0.28, steps: 0.4, toxic: 0.58, thriving: 0.75, ask: 0.9 };

beforeEach(() => {
  confetti.burst.mockReset();
  confetti.stop.mockReset();
  confetti.burst.mockReturnValue(confetti.stop);
});

/** the section as the page sets it: a tall track, its content pinned in it */
function view(props: Parameters<typeof FocusMorph>[0] = { cta }) {
  return render(
    <section className="L-sec">
      <div className="L-wrap">
        <FocusMorph {...props} />
      </div>
    </section>,
  );
}
/** the track's box with the pinned content this share of the way through */
const at = (p: number) => layout(".L-sec", { top: -p * TRACK, height: TRACK });
function scrollTo(box: { top: number }, p: number) {
  box.top = -p * TRACK;
  act(() => { window.dispatchEvent(new Event("scroll")); });
}
const readout = (root: HTMLElement) => root.querySelector(".L-fm-readout") as HTMLElement;
const done = (root: HTMLElement) => root.querySelector(".L-fm-readout-done") as HTMLElement;
/** the needle's turn, in degrees */
const needle = (root: HTMLElement) => parseFloat(root.querySelector<SVGLineElement>(".L-fm-needle")?.style.transform.replace("rotate(", "") ?? "");
const picture = (root: HTMLElement) => root.querySelector("svg.L-c-svg") as SVGSVGElement;

describe("FocusMorph: what it says", () => {
  it("renders the eyebrow and the three heads, their marks taken out", () => {
    at(AT.start);
    view();
    expect(screen.getByText(words.eyebrow)).toBeInTheDocument();
    const heads = screen.getAllByRole("heading", { level: 2, hidden: true }).map((h) => h.textContent);
    expect(heads).toEqual([words.titleOthers, words.titleWe, words.titleHow].map((t) => (t ?? "").replace(/\*/g, "")));
  });

  it("renders the key: each level's name, label and note", () => {
    at(AT.start);
    const { container } = view();
    for (const level of words.levels.slice(0, 3)) {
      expect(container.querySelector(".L-fm-key")).toHaveTextContent(level.name);
      expect(container.querySelector(".L-fm-key")).toHaveTextContent(`${level.label}. ${level.note}`);
    }
  });

  it("renders the sprint steps, in order, with the proof figures under them", () => {
    at(AT.start);
    const { container } = view();
    expect(screen.getByText(words.stepsTitle)).toBeInTheDocument();
    const steps = Array.from(container.querySelectorAll(".L-fm-steps-list li"));
    expect(steps.map((li) => li.querySelector(".L-fm-steps-name")?.textContent)).toEqual(words.steps.map((s) => s.name));
    expect(steps.map((li) => li.querySelector(".L-fm-steps-line")?.textContent)).toEqual(words.steps.map((s) => s.line));
    expect(Array.from(container.querySelectorAll(".L-fm-proof dt")).map((dt) => dt.textContent)).toEqual((words.proof ?? []).map((p) => p.n));
  });

  it("leaves out the steps and the call-out when the content has none", () => {
    at(AT.start);
    const { container } = view({ words: { ...words, stepsTitle: "", callout: "" }, cta });
    expect(container.querySelector(".L-fm-steps")).not.toBeInTheDocument();
    expect(container.querySelector(".L-fm-callout")).not.toBeInTheDocument();
  });

  it("names the dial for its two ends", () => {
    at(AT.start);
    view();
    const dial = screen.getByRole("img", { hidden: true, name: `A dial of the ${words.howLabel.toLowerCase()}, from ${words.dialLow} to ${words.dialHigh}` });
    expect(dial).toHaveTextContent(words.dialLow);
    expect(dial).toHaveTextContent(words.dialHigh);
  });

  it("says the two ends once, plainly, for a screen reader", () => {
    at(AT.start);
    const { container } = view();
    expect(container.querySelector(".L-fm-sr")?.textContent).toBe(
      `${words.dialLow}: ${RECOVERABLE} ${words.daysUnit} ${words.daysLine}, ${money(teamCost(RECOVERABLE))} ${words.moneyLine}. ${words.moneyNote} ${words.dialHigh}: 0 ${words.daysUnit}. ${words.doneLine}`,
    );
  });

  it("cites its source, with the report as a link in a new tab", () => {
    at(AT.toxic);
    view();
    expect(screen.getByText(new RegExp(words.source.slice(0, 30)))).toBeInTheDocument();
    const link = screen.getByRole("link", { name: words.reportLine });
    expect(link).toHaveAttribute("href", words.reportUrl);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("renders the congratulations line from the content's doneLine", () => {
    at(AT.thriving);
    const { container, unmount } = view();
    expect(done(container).textContent).toBe(words.doneLine);
    unmount();
    at(AT.thriving);
    const again = view({ words: { ...words, doneLine: "Well done, all of you." }, cta });
    expect(done(again.container).textContent).toBe("Well done, all of you.");
  });
});

describe("FocusMorph: the scroll is the clock", () => {
  it.each([
    [AT.start, "One circle: the enterprise"],
    [AT.individual, "Two nested circles: enterprise and individual"],
    [AT.team, "Three nested circles: enterprise, team, individual"],
    [AT.toxic, "Three people, filling with water as the dial moves from toxic to thriving"],
  ])("at %f of the way through, the picture is named: %s", (p, name) => {
    at(p);
    const { container } = view();
    expect(picture(container)).toHaveAttribute("aria-label", name);
  });

  it("takes the picture's name away while the call-out or the steps hold the stage, and shows those to assistive technology", () => {
    at(AT.callout);
    const first = view();
    expect(picture(first.container)).toHaveAttribute("aria-label", "");
    expect(first.container.querySelector(".L-fm-callout")).not.toHaveAttribute("aria-hidden");
    expect(first.container.querySelector(".L-fm-steps")).toHaveAttribute("aria-hidden", "true");
    first.unmount();

    at(AT.steps);
    const second = view();
    expect(picture(second.container)).toHaveAttribute("aria-label", "");
    expect(second.container.querySelector(".L-fm-steps")).not.toHaveAttribute("aria-hidden");
    expect(second.container.querySelector(".L-fm-callout")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows one head at a time to assistive technology", () => {
    const shown = (root: HTMLElement) => Array.from(root.querySelectorAll(".L-fm-title")).map((h) => !h.hasAttribute("aria-hidden"));
    at(AT.start);
    const a = view();
    expect(shown(a.container)).toEqual([true, false, false]);
    a.unmount();
    at(AT.team);
    const b = view();
    expect(shown(b.container)).toEqual([false, true, false]);
    b.unmount();
    at(AT.toxic);
    const d = view();
    expect(shown(d.container)).toEqual([false, false, true]);
  });

  it("at the toxic end: the needle flat to the left, the days and the cost a team could have back", () => {
    at(AT.toxic);
    const { container } = view();
    expect(needle(container)).toBe(0);
    expect(readout(container)).not.toHaveAttribute("data-there");
    expect(container.querySelector(".L-fm-readout-big strong")?.textContent).toBe(`${days(RECOVERABLE)} ${words.daysUnit}`);
    expect(container.querySelector(".L-fm-readout-money strong")?.textContent).toBe(money(teamCost(RECOVERABLE)));
    expect(container.querySelector(".L-fm-readouts")).not.toHaveAttribute("aria-hidden");
  });

  it("at rest on thriving: the needle flat to the right, no days left and no cost", () => {
    at(AT.thriving);
    const { container } = view();
    expect(needle(container)).toBe(180);
    expect(readout(container)).toHaveAttribute("data-there", "true");
    expect(container.querySelector(".L-fm-readout-big strong")?.textContent).toBe(`0 ${words.daysUnit}`);
    expect(container.querySelector(".L-fm-readout-money strong")?.textContent).toBe(money(0));
  });

  it("halfway through the sweep the figures are between the two ends", () => {
    at(0.665);
    const { container } = view();
    const shownDays = Number(container.querySelector(".L-fm-readout-big strong")?.textContent?.split(" ")[0]);
    expect(shownDays).toBeGreaterThan(0);
    expect(shownDays).toBeLessThan(RECOVERABLE);
    expect(readout(container)).not.toHaveAttribute("data-there");
  });

  it("writes the beats on the pinned content for the CSS to read, and takes them off when it goes", () => {
    at(AT.thriving);
    const { container, unmount } = view();
    const stage = container.querySelector(".L-wrap") as HTMLElement;
    expect(stage.style.getPropertyValue("--p")).toBe("1.0000");
    expect(stage.style.getPropertyValue("--q")).toBe("1.0000");
    expect(stage.style.getPropertyValue("--c")).toBe("0.0000");
    expect(picture(container).style.getPropertyValue("--p")).toBe("1.0000");
    unmount();
    for (const k of ["--h", "--g", "--i", "--q", "--p", "--a", "--k", "--s", "--c", "--fm-dx", "--fm-dy"]) expect(stage.style.getPropertyValue(k)).toBe("");
  });
});

describe("FocusMorph: the ask", () => {
  it("links to the contact page with the button's words, out of the tab order until it has the stage", () => {
    at(AT.thriving);
    const { container } = view();
    const link = screen.getByRole("link", { hidden: true, name: new RegExp(cta.label) });
    expect(link).toHaveAttribute("href", ROUTES.contact);
    expect(link).toHaveAttribute("tabindex", "-1");
    expect(container.querySelector(".L-fm-cta")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".L-fm-cta-title")?.textContent).toBe(cta.title.replace(/\*/g, ""));
  });

  it("takes the stage at the end: the link can be reached and the figures are put away", () => {
    at(AT.ask);
    const { container } = view();
    const link = screen.getByRole("link", { name: new RegExp(cta.label) });
    expect(link).not.toHaveAttribute("tabindex");
    expect(container.querySelector(".L-fm-cta")).not.toHaveAttribute("aria-hidden");
    expect(container.querySelector(".L-fm-readouts")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".L-fm-meter")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { hidden: true, name: words.reportLine })).toHaveAttribute("tabindex", "-1");
  });

  it("renders no ask when it is given none", () => {
    at(AT.ask);
    const { container } = view({});
    expect(container.querySelector(".L-fm-cta")).not.toBeInTheDocument();
  });
});

describe("FocusMorph: confetti", () => {
  it("throws none for a first render at the toxic end", async () => {
    at(AT.toxic);
    const { container } = view();
    expect(readout(container)).not.toHaveAttribute("data-there");
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(confetti.burst).not.toHaveBeenCalled();
  });

  it("throws none at the top of the section", () => {
    at(AT.start);
    view();
    expect(confetti.burst).not.toHaveBeenCalled();
  });

  it("throws it once, from the congratulations line, when the dial reaches thriving", async () => {
    const box = at(AT.toxic);
    const { container } = view();
    expect(confetti.burst).not.toHaveBeenCalled();

    scrollTo(box, AT.thriving);
    await waitFor(() => expect(readout(container)).toHaveAttribute("data-there", "true"));
    expect(confetti.burst).toHaveBeenCalledTimes(1);
    expect(confetti.burst).toHaveBeenCalledWith(done(container));
    expect(done(container).textContent).toBe(words.doneLine);
  });

  it("does not throw it again while the dial rests on thriving", async () => {
    const box = at(AT.toxic);
    const { container } = view();
    scrollTo(box, AT.thriving);
    await waitFor(() => expect(readout(container)).toHaveAttribute("data-there", "true"));
    scrollTo(box, AT.thriving + 0.06);
    await waitFor(() => expect((container.querySelector(".L-wrap") as HTMLElement).style.getPropertyValue("--c")).not.toBe("0.0000"));
    scrollTo(box, AT.ask);
    await waitFor(() => expect(container.querySelector(".L-fm-cta")).not.toHaveAttribute("aria-hidden"));
    expect(confetti.burst).toHaveBeenCalledTimes(1);
  });

  it("does not throw it part of the way through the sweep", async () => {
    const box = at(AT.toxic);
    const { container } = view();
    scrollTo(box, 0.665);
    await waitFor(() => expect(needle(container)).toBeGreaterThan(0));
    expect(needle(container)).toBeLessThan(180);
    expect(confetti.burst).not.toHaveBeenCalled();
  });

  it("throws it again, and clears the last burst, each time the team gets back to thriving", async () => {
    const box = at(AT.toxic);
    const { container } = view();
    scrollTo(box, AT.thriving);
    await waitFor(() => expect(confetti.burst).toHaveBeenCalledTimes(1));
    scrollTo(box, AT.toxic);
    await waitFor(() => expect(readout(container)).not.toHaveAttribute("data-there"));
    expect(confetti.burst).toHaveBeenCalledTimes(1);
    expect(confetti.stop).not.toHaveBeenCalled();
    scrollTo(box, AT.thriving);
    await waitFor(() => expect(confetti.burst).toHaveBeenCalledTimes(2));
    expect(confetti.stop).toHaveBeenCalledTimes(1);
  });

  it("clears the burst when the section goes", async () => {
    const box = at(AT.toxic);
    const { unmount } = view();
    scrollTo(box, AT.thriving);
    await waitFor(() => expect(confetti.burst).toHaveBeenCalledTimes(1));
    unmount();
    expect(confetti.stop).toHaveBeenCalledTimes(1);
  });
});

describe("FocusMorph: the picture", () => {
  it("lights the circle under a click, and puts it out on a second click", () => {
    at(AT.start);
    const { container } = view();
    const svg = picture(container);
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      if (this === svg) return new DOMRect(0, 0, 640, 440);
      return this.matches(".L-sec") ? new DOMRect(0, 0, 0, TRACK) : new DOMRect(0, 0, 0, 0);
    });
    const root = container.querySelector(".L-fm") as HTMLElement;
    expect(root).not.toHaveAttribute("data-hot");
    act(() => { svg.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 320, clientY: 220 })); });
    expect(root).toHaveAttribute("data-hot", "org");
    expect(container.querySelector(".L-fm-g-org")).toHaveAttribute("data-on", "true");
    expect(container.querySelector(".L-fm-item-org")).toHaveAttribute("data-on", "true");
    act(() => { svg.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 320, clientY: 220 })); });
    expect(root).not.toHaveAttribute("data-hot");
  });

  it("lights nothing for a click outside every circle", () => {
    at(AT.start);
    const { container } = view();
    const svg = picture(container);
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      if (this === svg) return new DOMRect(0, 0, 640, 440);
      return this.matches(".L-sec") ? new DOMRect(0, 0, 0, TRACK) : new DOMRect(0, 0, 0, 0);
    });
    act(() => { svg.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 2, clientY: 2 })); });
    expect(container.querySelector(".L-fm")).not.toHaveAttribute("data-hot");
  });

  it("starts no motion loop under reduced motion", () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const observe = vi.spyOn(IntersectionObserver.prototype, "observe");
    at(AT.start);
    view();
    expect(observe).not.toHaveBeenCalled();
  });

  it("watches the picture, to move only while it is on screen, when motion is allowed", () => {
    const observe = vi.spyOn(IntersectionObserver.prototype, "observe");
    at(AT.start);
    const { container } = view();
    expect(observe).toHaveBeenCalledWith(picture(container));
  });
});
