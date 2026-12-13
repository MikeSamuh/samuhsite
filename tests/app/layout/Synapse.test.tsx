import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { media } from "../../setup/dom";
import Synapse from "@/app/layout/Synapse";

/** src/app/layout/Synapse.tsx: the drifting network behind a page or a
 *  section. Decoration only, so what matters is that it is hidden from
 *  assistive tech, draws the same picture every time, holds still for
 *  reduced motion and cleans up after itself. */

const REDUCED = "(prefers-reduced-motion: reduce)";

let frames: Map<number, FrameRequestCallback>;
let nextId: number;

/** requestAnimationFrame, run by hand. */
const runFrame = (now: number) => {
  const due = [...frames.values()];
  frames.clear();
  act(() => due.forEach((cb) => cb(now)));
};

beforeEach(() => {
  frames = new Map();
  nextId = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++nextId, cb); return nextId; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames.delete(id); });
});

afterEach(() => {
  frames.clear();
});

const net = (container: HTMLElement) => ({
  wrap: container.querySelector<HTMLElement>(".bd-synapse")!,
  svg: container.querySelector<SVGSVGElement>("svg.bd-net")!,
  nodes: [...container.querySelectorAll<SVGCircleElement>(".net-node")],
  lines: [...container.querySelectorAll<SVGPathElement>(".net-line")],
  signals: [...container.querySelectorAll<SVGPathElement>(".net-signal")],
});

describe("Synapse", () => {
  it("is decoration: hidden from assistive tech, with nothing to focus", () => {
    const { container } = render(<Synapse />);
    const { wrap } = net(container);
    expect(wrap).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
  });

  it("draws a field of nodes, a line and a signal for every link, each line between two nodes", () => {
    const { container } = render(<Synapse />);
    const { nodes, lines, signals } = net(container);
    expect(nodes.length).toBeGreaterThan(0);
    expect(lines.length).toBeGreaterThan(0);
    expect(signals).toHaveLength(lines.length);
    // every link joins two different nodes once, so there are fewer links than pairs
    expect(lines.length).toBeLessThan((nodes.length * (nodes.length - 1)) / 2);
    for (const n of nodes) {
      expect(Number(n.getAttribute("r"))).toBeGreaterThan(0);
      expect(Number.isFinite(Number(n.getAttribute("cx")))).toBe(true);
      expect(Number.isFinite(Number(n.getAttribute("cy")))).toBe(true);
    }
  });

  it("draws the same picture on every load", () => {
    const a = render(<Synapse />);
    const first = a.container.innerHTML;
    a.unmount();
    const b = render(<Synapse />);
    expect(b.container.innerHTML).toBe(first);
  });

  it("keeps its nodes a minimum distance apart, so the field reads as scattered", () => {
    const { container } = render(<Synapse />);
    const pts = net(container).nodes.map((n) => [Number(n.getAttribute("cx")), Number(n.getAttribute("cy"))]);
    let nearest = Infinity;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) nearest = Math.min(nearest, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
    // the generator refuses a node within 8 units of another; positions are kept to two decimals
    expect(nearest).toBeGreaterThanOrEqual(8 - 0.01);
  });

  it("shows the whole field behind a page, and a wider window on it inside a section", () => {
    const page = render(<Synapse />);
    const pageBox = net(page.container).svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(net(page.container).wrap).not.toHaveClass("bd-synapse-local");
    page.unmount();
    const local = render(<Synapse scope="section" />);
    const localBox = net(local.container).svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(net(local.container).wrap).toHaveClass("bd-synapse-local");
    expect(localBox[2]).toBeGreaterThan(pageBox[2]);
    expect(localBox[3]).toBe(localBox[2]);
    // the wider window is centred on the same field
    expect(localBox[0] + localBox[2] / 2).toBe(pageBox[0] + pageBox[2] / 2);
  });

  it("draws its links on the first frame, each a curve between two points", () => {
    const { container } = render(<Synapse />);
    const { lines, signals } = net(container);
    expect(lines[0].getAttribute("d")).toBeNull();
    expect(frames.size).toBe(1);
    runFrame(performance.now());
    for (const path of [...lines, ...signals]) expect(path.getAttribute("d")).toMatch(/^M\s*-?[\d.]+[ ,]-?[\d.]+\s*Q\s*-?[\d.]/);
  });

  it("keeps moving: each frame asks for the next, and the nodes drift", () => {
    const { container } = render(<Synapse />);
    const { nodes } = net(container);
    const t0 = performance.now();
    runFrame(t0 + 16);
    const before = nodes.map((n) => `${n.getAttribute("cx")},${n.getAttribute("cy")}`);
    expect(frames.size).toBe(1);
    runFrame(t0 + 5000);
    const after = nodes.map((n) => `${n.getAttribute("cx")},${n.getAttribute("cy")}`);
    expect(after).not.toEqual(before);
    expect(frames.size).toBe(1);
  });

  it("draws one still frame for a visitor who asked for less motion, and listens to no pointer", () => {
    media.matches.add(REDUCED);
    const listened = vi.spyOn(window, "addEventListener");
    const { container } = render(<Synapse />);
    const { nodes, lines } = net(container);
    const t0 = performance.now();
    runFrame(t0 + 16);
    const still = nodes.map((n) => `${n.getAttribute("cx")},${n.getAttribute("cy")}`);
    expect(lines[0].getAttribute("d")).toBeTruthy();
    // no loop: the frame did not ask for another
    expect(frames.size).toBe(0);
    expect(listened.mock.calls.map(([type]) => type)).not.toContain("pointermove");
    // it still follows the scroll, without drift
    act(() => { window.dispatchEvent(new Event("scroll")); });
    expect(frames.size).toBe(1);
    runFrame(t0 + 9000);
    expect(nodes.map((n) => `${n.getAttribute("cx")},${n.getAttribute("cy")}`)).toEqual(still);
  });

  it("inside a section, runs only while the section is on screen", () => {
    let seen: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) { seen = cb; }
      observe(el: Element) { observed.push(el); }
      unobserve() {}
      disconnect() { disconnect(); }
    });
    const { container, unmount } = render(<section><Synapse scope="section" /></section>);
    expect(observed).toEqual([container.querySelector("section")]);
    expect(frames.size).toBe(0);
    act(() => seen!([{ isIntersecting: true }]));
    expect(frames.size).toBe(1);
    runFrame(performance.now() + 16);
    expect(net(container).wrap.style.getPropertyValue("--sec-p")).toMatch(/^[01]\.\d{4}$/);
    act(() => seen!([{ isIntersecting: false }]));
    expect(frames.size).toBe(0);
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it("stops its loop and takes every listener back when it leaves the page", () => {
    const added = vi.spyOn(window, "addEventListener");
    const removed = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<Synapse />);
    expect(frames.size).toBe(1);
    const mine = added.mock.calls.map(([type]) => type).filter((t) => ["scroll", "pointermove", "pointerleave"].includes(t));
    expect(mine.sort()).toEqual(["pointerleave", "pointermove", "scroll"]);
    unmount();
    expect(frames.size).toBe(0);
    expect(removed.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(mine));
  });

  it("takes a pointer mode without redrawing the field", () => {
    const { container, rerender } = render(<Synapse mode="well" />);
    const before = net(container).nodes.length;
    rerender(<Synapse mode="gather" />);
    expect(net(container).nodes).toHaveLength(before);
    act(() => { window.dispatchEvent(new MouseEvent("pointermove", { clientX: 10, clientY: 10 })); });
    expect(() => runFrame(performance.now() + 16)).not.toThrow();
  });
});
