"use client";

import { useEffect, useRef, useState } from "react";
import type { HomeContent } from "@/lib/content/defaults";

// The team states, home section 3 (2 Dec 2026): a headline in a floating
// shape, the leader's own words under it. The section is a tall track and
// its content pins, as the circles section's does; the scroll is the clock.
//
// One idea to a scroll (the client, 3 Dec 2026: three still circles in a
// row read flat). The three shapes, a squiggle, an octagon and a circle,
// share one field. One holds the middle at full size with its headline in
// it and its quote under the field; the other two wait small at the
// field's corners. Scrolling on, they change places: the one in the middle
// shrinks away to a corner, the next grows into the middle, and the third
// crosses the field over the top, so all three move and change size at
// every turn. After the third has had its turn the words go, each shape
// rounds out to a circle, and the three come together as one: the first
// circle of the circles section below. That section is pulled up under
// this one (layout.css) so it is already pinned behind, unseen; its circle
// sits where these land, and it fades in over them before they let go.
// The handover is Who.tsx's, which this replaced.
//
// The shapes hold words, so they are HTML moved and scaled by transform;
// each outline is an svg path drawn from a radius at every angle, which is
// what lets it round out, and its line is kept at its weight by dividing
// it by the scale. The scroll is followed on a short lag so a mouse
// wheel's steps come out as one glide. Nothing here re-renders on scroll
// but whose turn it is.

type Kind = "squiggle" | "octagon" | "circle";
/** all three take the wavy rim (the client, notes of 4 Dec 2026: "we like
 *  this shape, the others are less interesting"); the octagon and the
 *  circle stay defined for the merge into one */
const KINDS: Kind[] = ["squiggle", "squiggle", "squiggle"];

/** the outline's radius in its 100-unit box, and how many points draw it */
const R = 47;
const POINTS = 144;
/** each shape's radius at an angle */
const RADIUS: Record<Kind, (a: number) => number> = {
  circle: () => R,
  // nine shallow waves round the rim
  squiggle: (a) => R * (0.965 + 0.035 * Math.sin(9 * a)),
  // a regular octagon whose corners reach a little past the circle
  octagon: (a) => {
    const seg = Math.PI / 4;
    const off = (((a % seg) + seg) % seg) - seg / 2;
    return (R * 1.045 * Math.cos(seg / 2)) / Math.cos(off);
  },
};
/** the outline at m: its own shape at 0, a circle at 1 */
function outline(kind: Kind, m: number): string {
  let d = "";
  for (let k = 0; k < POINTS; k++) {
    const a = (k / POINTS) * Math.PI * 2;
    const r = RADIUS[kind](a) * (1 - m) + R * m;
    d += `${k ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** where a shape can be, as shares of the field, and its size against the
 *  one in the middle: the middle, then the two corners it waits in */
const SLOTS = [
  { x: 0.5, y: 0.5, s: 1 },
  { x: 0.9, y: 0.78, s: 0.3 },
  { x: 0.1, y: 0.2, s: 0.24 },
];
/** how far a move swings off the straight line, as a share of the field's
 *  height, by the slot it leaves: the corner-to-corner crossing goes wide,
 *  over the top, clear of the middle */
const SWING = [0.1, 0.08, 0.5];
/** and how much it swells on the way */
const SWELL = [0, 0, 0.1];

/** the circles section's first circle, as shares of its picture's width
 *  and height (its frame is 640 by 440: centre 320, 220, radius 190) */
const ONE = { cx: 0.5, cy: 0.5, r: 190 / 640 };
/** the circles section is pinned behind for this share of a screen before
 *  this one lets go: layout.css pulls it up by as much */
const BEHIND = 0.2;
/** the turns share the pinned scroll up to here, and each change of
 *  places takes this much of a turn either side of its line */
const TURNS = 0.7;
const CHANGE = 0.24;
/** then the coming together */
const MERGE = { from: 0.72, to: 0.88 };
/** the handover, as shares of the stretch the next section is pinned
 *  behind: this head's words go, the next section comes in, then these
 *  shapes go */
const WORDS_OUT = { from: 0, to: 0.3 };
const NEXT_IN = { from: 0.3, to: 0.65 };
const GONE = { from: 0.65, to: 0.98 };
/** the lag the drawing follows the scroll on, in milliseconds */
const GLIDE = 170;
/** the line's weight, in pixels: its own, and the circles section's */
const LINE = { own: 1.5, one: 3 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const over = (p: number, span: { from: number; to: number }) => ease(clamp((p - span.from) / (span.to - span.from)));

/** an element's place inside the stage, by layout alone: transforms on the
 *  way up are not counted */
function placeIn(el: HTMLElement, stage: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = el; n && n !== stage; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y };
}

export function States({ c }: { c: HomeContent["states"] }) {
  const root = useRef<HTMLDivElement>(null);
  // whose turn it is
  const [turn, setTurn] = useState(0);
  // the shapes are one, or on their way: the words are gone
  const [merged, setMerged] = useState(false);
  const items = c.items.slice(0, 3);
  const count = items.length;

  useEffect(() => {
    const el = root.current;
    const track = el?.closest<HTMLElement>(".L-sec");
    const stage = el?.closest<HTMLElement>(".L-wrap");
    const field = el?.querySelector<HTMLElement>(".L-states-field");
    if (!el || !track || !stage || !field || !count) return;
    const orbs = Array.from(field.querySelectorAll<HTMLElement>(".L-state-move"));
    const paths = orbs.map((o) => o.querySelector<SVGPathElement>("path"));
    const heads = orbs.map((o) => o.querySelector<HTMLElement>("h3"));
    const head = stage.querySelector<HTMLElement>(".L-head");
    // the circles section, when it follows this one
    const sib = track.nextElementSibling as HTMLElement | null;
    const next = sib?.matches('.L-s-circles[data-v="morph"]') ? sib : null;
    const nextStage = next?.querySelector<HTMLElement>(".L-wrap");
    const nextPic = next?.querySelector<SVGSVGElement>(".L-c-svg");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const g = { to: 0, at: -1, raf: 0, last: 0, scroll: 0, round: -1 };

    const draw = (p: number) => {
      // where the turns have got to: 0, 1, 2 at rest on each, between while they change places
      const u = (p / TURNS) * count;
      let beat = 0;
      for (let k = 1; k < count; k++) beat += over(u, { from: k - CHANGE, to: k + CHANGE });
      const b = Math.min(count - 2, Math.floor(beat));
      const t = count > 1 ? beat - b : 0;
      const m = nextStage && nextPic ? over(p, MERGE) : 0;
      setTurn(Math.round(beat));
      setMerged(m > 0.35);
      stage.style.setProperty("--m", m.toFixed(4));
      const W = field.clientWidth;
      const H = field.clientHeight;
      // the circle they become, in the field's own space: both stages pin
      // at the same line, so the next picture's place in its stage is
      // where it will be in this one
      let to: { x: number; y: number; r: number } | null = null;
      if (nextStage && nextPic && m > 0) {
        const pic = nextPic.getBoundingClientRect();
        const ns = nextStage.getBoundingClientRect();
        const f = placeIn(field, stage);
        to = { x: pic.left - ns.left + pic.width * ONE.cx - f.x, y: pic.top - ns.top + pic.height * ONE.cy - f.y, r: pic.width * ONE.r };
      }
      orbs.forEach((orb, j) => {
        const d = orb.offsetWidth || 1;
        // the slot it holds on this turn, and the one it is leaving for
        const r0 = (((j - b) % count) + count) % count;
        const r1 = (r0 + count - 1) % count;
        const A = SLOTS[r0];
        const B = SLOTS[r1];
        const dx = (B.x - A.x) * W;
        const dy = (B.y - A.y) * H;
        const len = Math.hypot(dx, dy) || 1;
        const swing = Math.sin(Math.PI * t) * SWING[r0] * H;
        let x = lerp(A.x, B.x, t) * W + (dy / len) * swing;
        let y = lerp(A.y, B.y, t) * H - (dx / len) * swing;
        let s = lerp(A.s, B.s, t) + Math.sin(Math.PI * t) * SWELL[r0];
        if (to) { x = lerp(x, to.x, m); y = lerp(y, to.y, m); s = lerp(s, to.r / ((d * R) / 100), m); }
        orb.style.transform = `translate(${(x - d / 2).toFixed(2)}px, ${(y - d / 2).toFixed(2)}px) scale(${s.toFixed(4)})`;
        // how much it is the one in the middle: its headline shows with that
        const mid = r0 === 0 ? 1 - t : r1 === 0 ? t : 0;
        orb.style.zIndex = mid > 0.5 ? "2" : "1";
        const h3 = heads[j];
        if (h3) h3.style.opacity = (clamp((mid - 0.55) / 0.35) * clamp(1 - m * 3)).toFixed(3);
        const path = paths[j];
        if (path) {
          // the line at its weight whatever the scale: the box is 100 units across
          path.style.strokeWidth = (lerp(LINE.own, LINE.one, m) / ((d / 100) * s)).toFixed(3);
          // a light tint in the one in the middle, gone as they come together
          path.style.fillOpacity = (0.07 * mid * (1 - m)).toFixed(4);
        }
      });
      // the outlines round out as they come together; drawn only when that moves
      const round = Math.round(m * 200);
      if (round !== g.round) {
        g.round = round;
        paths.forEach((path, j) => path?.setAttribute("d", outline(KINDS[j % KINDS.length], m)));
      }
    };

    const follow = (now: number) => {
      const dt = g.last ? Math.min(64, now - g.last) : 16;
      g.last = now;
      g.at += (g.to - g.at) * (1 - Math.exp(-dt / GLIDE));
      const done = Math.abs(g.to - g.at) < 0.0004;
      if (done) g.at = g.to;
      draw(g.at);
      g.raf = done ? 0 : requestAnimationFrame(follow);
      if (done) g.last = 0;
    };

    const read = () => {
      g.scroll = 0;
      const rect = track.getBoundingClientRect();
      const cs = getComputedStyle(track);
      const padTop = parseFloat(cs.paddingTop) || 0;
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 0;
      const travel = rect.height - padTop - padBottom - stage.offsetHeight;
      g.to = travel > 0 ? clamp((navH - rect.top - padTop) / travel) : 0;
      // the first reading, a resize and reduced motion draw at once
      if (still || g.at < 0) { g.at = g.to; draw(g.at); }
      else if (!g.raf) g.raf = requestAnimationFrame(follow);
      if (!next) return;
      // how long the next section has been pinned, against the stretch it
      // is pinned behind this one
      const nr = next.getBoundingClientRect();
      const t = clamp((navH - nr.top - (parseFloat(getComputedStyle(next).paddingTop) || 0)) / (BEHIND * window.innerHeight));
      next.style.setProperty("--who-x", over(t, NEXT_IN).toFixed(4));
      next.toggleAttribute("data-who-wait", t < NEXT_IN.to);
      el.style.opacity = (1 - over(t, GONE)).toFixed(3);
      // side by side the head holds until the next head takes its place;
      // on one column the circle lands where the head is, so it goes first
      const one = getComputedStyle(stage).gridTemplateColumns.split(" ").length === 1;
      if (head) head.style.opacity = (one ? 1 - over(g.to, MERGE) : 1 - over(t, WORDS_OUT)).toFixed(3);
    };
    const on = () => { if (!g.scroll) g.scroll = requestAnimationFrame(read); };
    const resize = () => { g.at = -1; on(); };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(g.scroll);
      cancelAnimationFrame(g.raf);
      stage.style.removeProperty("--m");
      el.style.removeProperty("opacity");
      head?.style.removeProperty("opacity");
      next?.style.removeProperty("--who-x");
      next?.removeAttribute("data-who-wait");
    };
  }, [count]);

  return (
    <div className="L-states" ref={root} data-merged={merged || undefined}>
      <div className="L-states-field">
        {items.map((it, i) => (
          <div className="L-state-move" key={it.name} data-kind={KINDS[i % KINDS.length]} data-on={turn === i || undefined} aria-hidden={turn !== i || merged || undefined}>
            {/* moved by the scroll; the shape inside drifts on its own slow cycle */}
            <div className="L-state-orb">
              <svg className="L-state-shape" viewBox="-50 -50 100 100" aria-hidden="true"><path d={outline(KINDS[i % KINDS.length], 0)} /></svg>
              <h3>{it.name}</h3>
            </div>
          </div>
        ))}
      </div>
      {/* the words of the one in the middle, one at a time in one place */}
      <div className="L-states-quotes">
        {items.map((it, i) => (
          <p key={it.name} data-on={(turn === i && !merged) || undefined} aria-hidden={turn !== i || merged || undefined}>&ldquo;{it.quote}&rdquo;</p>
        ))}
      </div>
    </div>
  );
}
