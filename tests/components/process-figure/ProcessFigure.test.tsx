import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProcessFigure, StageFigure } from "@/components/process-figure/ProcessFigure";
import { POSES, type PoseId } from "@/components/process-figure/figures";
import { MORPHS } from "@/components/process-figure/morphs";
import { media } from "../../setup/dom";

// The setup's IntersectionObserver never reports. This one keeps what was
// made, so a test can say the figure has left or entered the view.
type Entry = Pick<IntersectionObserverEntry, "isIntersecting" | "intersectionRatio">;
const observers: Seen[] = [];
class Seen {
  watched: Element[] = [];
  disconnected = false;
  constructor(private readonly cb: (entries: Entry[]) => void, readonly options?: IntersectionObserverInit) { observers.push(this); }
  observe(el: Element) { this.watched.push(el); }
  unobserve() {}
  disconnect() { this.disconnected = true; this.watched = []; }
  takeRecords() { return []; }
  report(entry: Entry) { act(() => this.cb([entry])); }
}
const OUT: Entry = { isIntersecting: false, intersectionRatio: 0 };
const HALF: Entry = { isIntersecting: true, intersectionRatio: 0.5 };
const EDGE: Entry = { isIntersecting: true, intersectionRatio: 0.1 };

beforeEach(() => {
  observers.length = 0;
  vi.stubGlobal("IntersectionObserver", Seen);
});

/** the figure with the direction's speed set on the page around it, as the site's tokens do */
const timed = (ui: React.ReactElement, dur = "40ms") => <div style={{ "--dur": dur } as React.CSSProperties}>{ui}</div>;
const parts = (root: HTMLElement) => {
  const svg = root.querySelector("svg.process-figure") as SVGSVGElement;
  const [rest, live] = Array.from(svg.querySelectorAll<SVGGElement>(":scope > g"));
  return { svg, rest, live };
};
const drawn = (g: SVGGElement) => Array.from(g.querySelectorAll("path")).map((p) => p.getAttribute("d"));
/** the first point of a morph part's ring, as the player writes it */
const first = (ring: number[]) => `M${ring[0].toFixed(1)},${ring[1].toFixed(1)}`;
/** the observer the figure made, once its morph data is in */
const watching = async () => {
  await waitFor(() => expect(observers.at(-1)?.watched).toHaveLength(1));
  return observers.at(-1) as Seen;
};

describe("ProcessFigure at rest", () => {
  it.each(Object.keys(POSES) as PoseId[])("draws the %s pose, as decoration", (pose) => {
    const { container } = render(<ProcessFigure pose={pose} />);
    const { svg, rest, live } = parts(container);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("viewBox", "0 0 512 512");
    expect(drawn(rest)).toEqual(POSES[pose]);
    expect(live.style.display).toBe("none");
    expect(live.children).toHaveLength(0);
  });

  it("watches nothing when it has no pose to come from", async () => {
    render(timed(<ProcessFigure pose="align" />));
    await act(async () => { await Promise.resolve(); });
    expect(observers).toHaveLength(0);
  });

  it("watches nothing under reduced motion: the rest pose only", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const { container } = render(timed(<ProcessFigure pose="align" from="discover" />));
    await act(async () => { await Promise.resolve(); });
    expect(observers).toHaveLength(0);
    expect(drawn(parts(container).rest)).toEqual(POSES.align);
  });

  it("skips the morph when the page gives no speed for it", async () => {
    render(<ProcessFigure pose="align" from="discover" />);
    await act(async () => { await Promise.resolve(); });
    expect(observers).toHaveLength(0);
  });
});

describe("ProcessFigure scrolling in", () => {
  it("watches itself at nought and at half in view, once the morph data is in", async () => {
    const { container } = render(timed(<ProcessFigure pose="align" from="discover" />));
    const io = await watching();
    expect(io.watched[0]).toBe(parts(container).svg);
    expect(io.options).toEqual({ threshold: [0, 0.5] });
  });

  it("arms out of view: the previous pose, drawn from the morph's own start, in place of the rest pose", async () => {
    const { container } = render(timed(<ProcessFigure pose="align" from="discover" />));
    const io = await watching();
    io.report(OUT);
    const { svg, rest, live } = parts(container);
    const morph = MORPHS["discover>align"];
    expect(live.style.display).toBe("");
    expect(rest.style.display).toBe("none");
    expect(svg).toHaveClass("is-moving");
    expect(drawn(live)).toHaveLength(morph.length);
    drawn(live).forEach((d, k) => {
      expect(d?.startsWith(first(morph[k].from))).toBe(true);
      expect(d?.endsWith("Z")).toBe(true);
    });
    expect(Array.from(live.querySelectorAll("path")).map((p) => p.classList.contains("process-hole"))).toEqual(morph.map((m) => Boolean(m.hole)));
  });

  it("plays when half of it is in view, ends on the rest pose, and stops watching", async () => {
    const { container } = render(timed(<ProcessFigure pose="align" from="discover" />));
    const io = await watching();
    io.report(OUT);
    io.report(HALF);
    expect(io.disconnected).toBe(true);
    const { svg, rest, live } = parts(container);
    expect(svg).toHaveClass("is-moving");
    await waitFor(() => expect(svg).not.toHaveClass("is-moving"));
    expect(rest.style.display).toBe("");
    expect(live.style.display).toBe("none");
    const morph = MORPHS["discover>align"];
    drawn(live).forEach((d, k) => expect(d?.startsWith(first(morph[k].to))).toBe(true));
    expect(drawn(rest)).toEqual(POSES.align);
  });

  it("does not play for a figure that was in view from the start, or one only at the edge", async () => {
    const { container } = render(timed(<ProcessFigure pose="align" from="discover" />));
    const io = await watching();
    io.report(HALF);
    expect(parts(container).svg).not.toHaveClass("is-moving");
    expect(io.disconnected).toBe(false);
    io.report(OUT);
    io.report(EDGE);
    expect(parts(container).svg).toHaveClass("is-moving");
    expect(parts(container).live.style.display).toBe("");
    expect(io.disconnected).toBe(false);
  });

  it("runs a pair backwards when the data is only for the other direction", async () => {
    const [from, to] = (Object.keys(MORPHS)[0].split(">") as [PoseId, PoseId]);
    expect(MORPHS[`${to}>${from}`]).toBeUndefined();
    const { container } = render(timed(<ProcessFigure pose={from} from={to} />));
    const io = await watching();
    io.report(OUT);
    const morph = MORPHS[`${from}>${to}`];
    drawn(parts(container).live).forEach((d, k) => expect(d?.startsWith(first(morph[k].to))).toBe(true));
  });

  it("stops watching and goes back to the rest pose when it leaves the page", async () => {
    const { container, unmount } = render(timed(<ProcessFigure pose="align" from="discover" />));
    const io = await watching();
    io.report(OUT);
    const { svg, rest } = parts(container);
    unmount();
    expect(io.disconnected).toBe(true);
    expect(svg).not.toHaveClass("is-moving");
    expect(rest.style.display).toBe("");
  });
});

describe("StageFigure", () => {
  it("draws its pose at rest, as decoration", () => {
    const { container } = render(timed(<StageFigure pose="discover" />));
    const { svg, rest, live } = parts(container);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(drawn(rest)).toEqual(POSES.discover);
    expect(live.style.display).toBe("none");
  });

  it("morphs to a new pose when its pose changes, and ends on it", async () => {
    const { container, rerender } = render(timed(<StageFigure pose="discover" />));
    // the morph data loads after the first paint
    await act(async () => { await import("@/components/process-figure/morphs"); });
    rerender(timed(<StageFigure pose="align" />));
    const { svg, rest, live } = parts(container);
    expect(svg).toHaveClass("is-moving");
    expect(drawn(live)).toHaveLength(MORPHS["discover>align"].length);
    await waitFor(() => expect(svg).not.toHaveClass("is-moving"));
    expect(drawn(rest)).toEqual(POSES.align);
    expect(rest.style.display).toBe("");
  });

  it("morphs back the other way", async () => {
    const { container, rerender } = render(timed(<StageFigure pose="align" />));
    await act(async () => { await import("@/components/process-figure/morphs"); });
    rerender(timed(<StageFigure pose="discover" />));
    const { svg, live } = parts(container);
    expect(svg).toHaveClass("is-moving");
    const morph = MORPHS["discover>align"];
    expect(drawn(live)[0]?.startsWith(first(morph[0].to))).toBe(true);
    await waitFor(() => expect(svg).not.toHaveClass("is-moving"));
  });

  it("does not move when it is drawn again with the same pose", async () => {
    const { container, rerender } = render(timed(<StageFigure pose="discover" />));
    await act(async () => { await import("@/components/process-figure/morphs"); });
    rerender(timed(<StageFigure pose="discover" />));
    expect(parts(container).svg).not.toHaveClass("is-moving");
  });

  it("snaps to the new pose under reduced motion", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const { container, rerender } = render(timed(<StageFigure pose="discover" />));
    await act(async () => { await import("@/components/process-figure/morphs"); });
    rerender(timed(<StageFigure pose="ritualize" />));
    const { svg, rest, live } = parts(container);
    expect(svg).not.toHaveClass("is-moving");
    expect(drawn(rest)).toEqual(POSES.ritualize);
    expect(live.style.display).toBe("none");
  });

  it("snaps when the page gives no speed for the morph", async () => {
    const { container, rerender } = render(<StageFigure pose="discover" />);
    await act(async () => { await import("@/components/process-figure/morphs"); });
    rerender(<StageFigure pose="align" />);
    expect(parts(container).svg).not.toHaveClass("is-moving");
    expect(drawn(parts(container).rest)).toEqual(POSES.align);
  });
});
