import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Who, useActiveItem } from "@/components/focus-morph/Who";
import { DEFAULTS } from "@/lib/content/defaults";
import { ROUTES } from "@/lib/site";
import { layout, rect } from "../helpers";

const c = DEFAULTS.home.who;
const TRACK = 10000;
/** a title as the page shows it: its marks taken out, its lines run together */
const plain = (s: string) => s.replace(/[*~]/g, "").replace(/\n/g, "");

function view(content = c) {
  return render(
    <section className="L-sec">
      <div className="L-wrap">
        <Who c={content} />
      </div>
    </section>,
  );
}
const at = (p: number) => layout(".L-sec", { top: -p * TRACK, height: TRACK });
const titles = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(".L-ws-title"));

describe("Who", () => {
  it("renders the kicker and one title for each of the two beats", () => {
    at(0);
    const { container } = view();
    expect(screen.getByText(c.kicker)).toBeInTheDocument();
    expect(titles(container).map((t) => t.textContent)).toEqual(c.items.slice(0, 2).map((it) => plain(it.title ?? "")));
    expect(screen.getAllByRole("heading", { level: 2, hidden: true })).toHaveLength(1);
  });

  it("starts on leaders: the first title is on and the picture is one person", () => {
    at(0);
    const { container } = view();
    const [a, b] = titles(container);
    expect(a).toHaveAttribute("data-on");
    expect(a).not.toHaveAttribute("aria-hidden");
    expect(b).not.toHaveAttribute("data-on");
    expect(b).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("img", { name: "One person" })).toBeInTheDocument();
  });

  it("turns to teams and organizations past the middle of the org's arrival", () => {
    at(0.5);
    const { container } = view();
    const [a, b] = titles(container);
    expect(b).toHaveAttribute("data-on");
    expect(a).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("img", { name: "An organization: several teams, each in its ring" })).toBeInTheDocument();
  });

  it("turns as the page scrolls, and back", async () => {
    const box = at(0);
    view();
    box.top = -0.5 * TRACK;
    act(() => { window.dispatchEvent(new Event("scroll")); });
    await waitFor(() => expect(screen.getByRole("img", { name: /An organization/ })).toBeInTheDocument());
    box.top = -0.1 * TRACK;
    act(() => { window.dispatchEvent(new Event("scroll")); });
    await waitFor(() => expect(screen.getByRole("img", { name: "One person" })).toBeInTheDocument());
  });

  it("stays on the first beat when the section is not a tall track", () => {
    layout(".L-sec", { top: -500, height: 0 });
    view();
    expect(screen.getByRole("img", { name: "One person" })).toBeInTheDocument();
  });

  it("draws three rows of three people, from one mask", () => {
    at(0);
    const { container } = view();
    expect(container.querySelectorAll(".L-fm-person")).toHaveLength(9);
    expect(container.querySelectorAll("mask")).toHaveLength(1);
  });

  it("shows the other two teams only once the organization has come", () => {
    at(0);
    const first = view();
    const others = (root: HTMLElement) => Array.from(root.querySelectorAll<SVGGElement>(".L-c-svg > g")).slice(0, 2).map((g) => g.style.opacity);
    expect(others(first.container)).toEqual(["0", "0"]);
    first.unmount();
    at(0.6);
    const { container } = view();
    expect(others(container)).toEqual(["1", "1"]);
  });

  it("has no coaches line while the content has none", () => {
    at(0);
    const { container } = view({ ...c, coaches: "" });
    expect(container.querySelector(".L-ws-coaches")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows the coaches line with its link to the contact page when there is one", () => {
    at(0);
    view({ ...c, coaches: "For coaches and consultants." });
    expect(screen.getByText(/For coaches and consultants\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: c.coachesLink })).toHaveAttribute("href", ROUTES.contact);
  });

  it("keeps its words for assistive technology when no section takes over from it", () => {
    at(1);
    const { container } = view();
    expect(container.querySelector(".L-ws-side")).not.toHaveAttribute("aria-hidden");
    expect(container.querySelector<SVGElement>(".L-c-svg")?.style.opacity).toBe("1");
  });
});

describe("useActiveItem", () => {
  /** a list whose items sit at these tops, and the hook reading it */
  function setup(tops: number[], below = 0) {
    const root = document.createElement("div");
    tops.forEach(() => root.appendChild(Object.assign(document.createElement("div"), { className: "item" })));
    document.body.appendChild(root);
    const items = Array.from(root.children);
    const box = { tops: [...tops] };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const i = items.indexOf(this);
      return rect(i < 0 ? 0 : box.tops[i], 10);
    });
    const hook = renderHook(() => {
      const ref = useRef<HTMLElement>(root);
      return useActiveItem(ref, ".item", below);
    });
    return { box, hook, root };
  }
  const scroll = () => act(() => { window.dispatchEvent(new Event("scroll")); });

  // the head sticks 28px under the nav (HEAD_TOP in the source); jsdom has no --nav-h, so the line is 28 + below
  it("is the last item whose top has passed the line under the stuck head", async () => {
    const { hook, root } = setup([-200, 20, 29, 400]);
    await waitFor(() => expect(hook.result.current).toBe(1));
    root.remove();
  });

  it("is the first item while none has passed the line", async () => {
    const { hook, box, root } = setup([100, 300, 500]);
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(hook.result.current).toBe(0);
    box.tops = [-300, -100, 100];
    scroll();
    await waitFor(() => expect(hook.result.current).toBe(1));
    root.remove();
  });

  it("moves the line down by `below`", async () => {
    const { hook, root } = setup([-200, 20, 100, 400], 80);
    await waitFor(() => expect(hook.result.current).toBe(2));
    root.remove();
  });

  it("follows the scroll both ways", async () => {
    const { hook, box, root } = setup([0, 300, 600]);
    box.tops = [-600, -300, 0];
    scroll();
    await waitFor(() => expect(hook.result.current).toBe(2));
    box.tops = [0, 300, 600];
    scroll();
    await waitFor(() => expect(hook.result.current).toBe(0));
    root.remove();
  });

  it("stays at nought with no items, and stops listening when it goes", async () => {
    const root = document.createElement("div");
    const hook = renderHook(() => useActiveItem(useRef<HTMLElement>(root), ".item", 0));
    expect(hook.result.current).toBe(0);
    hook.unmount();
    expect(() => scroll()).not.toThrow();
  });
});
