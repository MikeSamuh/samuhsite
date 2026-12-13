import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { burstConfetti } from "@/lib/confetti";
import { media } from "../setup/dom";

/** The numbers the burst is thrown with, from src/lib/confetti.ts. */
const PIECES = 140;
const FADE_AFTER = 1400;
const MAX_LIFE = 2600;
const START = 5000;

function context() {
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn<(x: number, y: number) => void>(),
    rotate: vi.fn(),
    fillRect: vi.fn<(x: number, y: number, w: number, h: number) => void>(),
    globalAlpha: 1,
    fillStyle: "",
  };
}

let ctx: ReturnType<typeof context>;
let frames: FrameRequestCallback[];
let cancel: ReturnType<typeof vi.fn<(id: number) => void>>;
let scope: HTMLElement;

const canvas = () => document.querySelector<HTMLCanvasElement>("canvas.L-confetti");
/** run the frame the burst last asked for, at `elapsed` ms into it */
const frame = (elapsed: number) => {
  const next = frames.pop();
  if (!next) throw new Error("no frame was asked for");
  next(START + elapsed);
};

beforeEach(() => {
  ctx = context();
  frames = [];
  cancel = vi.fn<(id: number) => void>();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", cancel);
  vi.spyOn(performance, "now").mockReturnValue(START);
  scope = document.createElement("div");
  document.body.appendChild(scope);
});

afterEach(() => {
  canvas()?.remove();
  scope.remove();
});

describe("burstConfetti", () => {
  it("does nothing for a visitor who asked for reduced motion", () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const cleanup = burstConfetti(scope);
    expect(canvas()).toBeNull();
    expect(frames).toHaveLength(0);
    expect(() => cleanup()).not.toThrow();
  });

  it("does nothing where a canvas cannot be drawn on", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const cleanup = burstConfetti(scope);
    expect(canvas()).toBeNull();
    expect(frames).toHaveLength(0);
    expect(() => cleanup()).not.toThrow();
  });

  it("puts one canvas over the page, hidden from assistive technology, sized to the window", () => {
    burstConfetti(scope);
    const el = canvas();
    expect(el?.parentElement).toBe(document.body);
    expect(el?.getAttribute("aria-hidden")).toBe("true");
    expect(el?.width).toBe(window.innerWidth);
    expect(el?.height).toBe(window.innerHeight);
    expect(ctx.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);
    expect(frames).toHaveLength(1);
  });

  it("draws at the screen's pixel ratio, up to 2", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    burstConfetti(scope);
    expect(canvas()?.width).toBe(window.innerWidth * 2);
    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
  });

  it("follows the window when it is resized, until it is cleaned up", () => {
    const cleanup = burstConfetti(scope);
    vi.stubGlobal("innerWidth", 500);
    vi.stubGlobal("innerHeight", 300);
    window.dispatchEvent(new Event("resize"));
    expect([canvas()?.width, canvas()?.height]).toEqual([500, 300]);
    const el = canvas();
    cleanup();
    vi.stubGlobal("innerWidth", 900);
    window.dispatchEvent(new Event("resize"));
    expect(el?.width).toBe(500);
  });

  it("reads its colours where the scope sits and leaves nothing behind in it", () => {
    burstConfetti(scope);
    expect(scope.childElementCount).toBe(0);
  });

  it("draws a hundred and forty pieces each frame, fully opaque at first", () => {
    burstConfetti(scope);
    frame(0);
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, window.innerWidth, window.innerHeight);
    expect(ctx.fillRect).toHaveBeenCalledTimes(PIECES);
    expect(ctx.save).toHaveBeenCalledTimes(PIECES);
    expect(ctx.restore).toHaveBeenCalledTimes(PIECES);
    expect(ctx.globalAlpha).toBe(1);
    expect(frames).toHaveLength(1);
  });

  it("fires two cannons from the sides, inward and up", () => {
    burstConfetti(scope);
    frame(0);
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.translate.mock.calls.forEach(([x, y], i) => {
      // even pieces leave the left cannon moving right, odd the right moving left
      if (i % 2 === 0) expect(x).toBeGreaterThan(w * 0.12);
      else expect(x).toBeLessThan(w * 0.88);
      expect(y).toBeLessThan(h * 0.72);
    });
  });

  it("draws each piece centred, no taller than itself: the height follows the spin", () => {
    burstConfetti(scope);
    frame(0);
    for (const [x, y, w, h] of ctx.fillRect.mock.calls) {
      expect(x).toBeCloseTo(-w / 2, 10);
      expect(w).toBeGreaterThanOrEqual(6);
      expect(w).toBeLessThanOrEqual(12);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(-2 * y + 1e-9);
      expect(-2 * y).toBeLessThanOrEqual(16);
    }
  });

  it("pulls every piece down a little more each frame", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    burstConfetti(scope);
    frame(0);
    frame(16);
    frame(32);
    const y = (n: number) => ctx.translate.mock.calls[n * PIECES][1];
    const first = y(1) - y(0);
    const second = y(2) - y(1);
    expect(second).toBeGreaterThan(first);
  });

  it("holds until 1400 ms, then dissolves evenly to nothing at 2600 ms", () => {
    burstConfetti(scope);
    frame(FADE_AFTER - 1);
    expect(ctx.globalAlpha).toBe(1);
    frame(FADE_AFTER + (MAX_LIFE - FADE_AFTER) / 2);
    expect(ctx.globalAlpha).toBeCloseTo(0.5, 10);
    frame(MAX_LIFE - 1);
    expect(ctx.globalAlpha).toBeGreaterThan(0);
    expect(ctx.globalAlpha).toBeLessThan(0.01);
    expect(canvas()).not.toBeNull();
  });

  it("takes the canvas away at the end of its life and asks for no more frames", () => {
    burstConfetti(scope);
    frame(MAX_LIFE);
    expect(ctx.globalAlpha).toBe(0);
    expect(canvas()).toBeNull();
    expect(frames).toHaveLength(0);
  });

  it("returns a clean-up that takes the canvas away, stops the frames, and is safe to call again", () => {
    const cleanup = burstConfetti(scope);
    cleanup();
    expect(canvas()).toBeNull();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledWith(1);
    cleanup();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("takes the canvas away on a timer when the frames never come, as in a background tab", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    burstConfetti(scope);
    vi.advanceTimersByTime(MAX_LIFE + 599);
    expect(canvas()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(canvas()).toBeNull();
  });

  it("drops that timer once it has cleaned up", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const cleanup = burstConfetti(scope);
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
});
