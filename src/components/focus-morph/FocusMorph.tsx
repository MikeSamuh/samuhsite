"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULTS, type HomeContent } from "@/lib/content/defaults";
import { mark } from "@/lib/content/shared";
import { RECOVERABLE, days as fmtDays, money, teamCost } from "@/lib/performance-tax";
import Link from "next/link";
import { ROUTES } from "@/lib/site";
import { REPORT } from "@/lib/report";

// Where others focus, where we focus, then what we aspire to, in one
// picture. The section is a tall track; its content pins while the visitor
// scrolls it, and the scroll drives the picture in two moves.
//
// At the top: a single dot, which grows as you scroll into two nested
// circles, the organization with the individual at its centre, headed
// "Where others focus", with a key beside the picture saying what each
// circle is. Scrolling on, the team circle grows in between them, lit
// because the team is the subject, the individual rises to the top of it,
// the head becomes "Where we focus" and the key keeps the team alone.
// The third move, the four-set Venn of capacities, was cut by the client on
// 2 November 2026; its geometry stays only so the shapes still interpolate.
// Between the circles and that beat a call-out holds the stage alone
// (Wilfred, 16 Nov 2026): how Samuh finds the tax, and with whom.
// In its place (Wilfred, 6 Nov 2026) a fourth beat: the circles give way
// to three hollow people, the team, and water rises through all three as
// one level. Beside them a dial of the work environment, tagged at its
// two ends alone, toxic and thriving. Two anchors since 3 Dec 2026 (the
// client's notes): the start, the worst case, and the end, thriving. The
// reader scrolls past the start and the dial plays to the end by itself,
// the needle, the water and the figures together; scrolling back above it
// plays it home again. What is between does not matter, the two ends do.
// The figures are recoverable days, against a fully thriving team, and
// their annual cost for a team of ten (src/lib/performance-tax.ts); at
// the end they read nought and the line congratulates. The CTA follows
// under the people. No animation library: the scroll position is the clock,
// and the geometry is interpolated; only the water's surface runs on its
// own time.
//
// Motion, as the Circles diagram has it: each circle floats on its own slow
// cycle, and all are drawn toward the pointer and tethered, so none moves
// more than five percent of the frame. Deeper circles follow with more
// lag. The star follows the pointer too, on a shorter tether, and is held
// inside every circle, so it never leaves the lens where the four meet.
// The pointer is smoothed on a requestAnimationFrame loop that writes
// transforms straight to the DOM, so nothing re-renders while the mouse
// moves. Hover is a geometric test against the live circle positions:
// nested, the innermost circle under the pointer; in the Venn, every
// circle under it, so a lens lights both of its circles and their two
// fills blend. Each hot circle takes a light fill, a heavier stroke, and
// its label and key entry take its colour. Reduced motion holds the
// circles still and keeps the hover and the scroll.
//
// Copy here is our draft, marked TODO(content). It describes and does not
// claim (CLAUDE.md rule 1). The star is the supplied PNG, placed, never
// redrawn (rule 2).

type Key = "org" | "team" | "ind" | "phys";
interface Shape { cx: number; cy: number; r: number }
interface Pt { x: number; y: number }

const FRAME = { w: 640, h: 440 };
const KEYS: Key[] = ["org", "team", "ind", "phys"];

/** the nested circles, as the Circles diagram draws them */
const START: Record<Key, Shape> = {
  org: { cx: 320, cy: 220, r: 190 },
  team: { cx: 320, cy: 182, r: 128 },
  ind: { cx: 320, cy: 120, r: 46 },
  // the fourth has not arrived yet: a point at the centre
  phys: { cx: 320, cy: 220, r: 0 },
};
/** where the individual sits before the team arrives: the centre */
const IND_ALONE = { cx: 320, cy: 220 };

/** the Venn: four equal circles on a square, every pair overlapping and all
 *  four sharing the middle, where the star goes. As large as the frame
 *  allows, so it reads at the nested circles' size */
const END: Record<Key, Shape> = {
  org: { cx: 245, cy: 145, r: 140 },
  team: { cx: 395, cy: 145, r: 140 },
  ind: { cx: 245, cy: 295, r: 140 },
  phys: { cx: 395, cy: 295, r: 140 },
};

/** the arrival, as a share of the section's climb from the foot of the
 *  view to where it pins: the head comes first, then the key and the two
 *  circles growing from a dot close behind it, so the picture is there by
 *  the time it stops */
const HEAD = { from: 0.05, to: 0.4 };
const GROW = { from: 0.2, to: 0.95 };
/** the track, as a share of the pinned scroll: the team arrives, the Venn
 *  comes last, a pause between each so it reads */
/** three beats on the pinned scroll (Wilfred, 2 Nov 2026): the enterprise
 *  alone, then the individual appears at its centre, then the team arrives
 *  between them */
/** the shares are of the track as it is in layout.css (the section's
 *  min-height, 865vh): the six steps and their longer track went on
 *  2 Dec 2026, and the beats before them take the scroll they always took */
const span = (from: number, to: number) => ({ from, to });
// 4 Dec 2026: the track grew from 865vh to 1065vh for the sprint beat
// (STEPS), and every beat before it was scaled by 865/1065 so it takes the
// scroll it took before
const INDIVIDUAL = span(0.024, 0.083);
const ARRIVE = span(0.119, 0.184);
/** the call-out between the circles and the people (Wilfred, 16 Nov 2026):
 *  the circles and the side column go (AWAY), one statement holds the
 *  stage alone (SAY in, SAID out), then the people come where it was */
const AWAY = span(0.214, 0.244);
const SAY = span(0.232, 0.262);
const SAID = span(0.303, 0.327);
/** the sprint beat (the client, notes of 4 Dec 2026): after the call-out,
 *  before the people, the four steps from insight to sustained performance
 *  hold the stage alone for most of a screen and a half */
const STEPS = span(0.322, 0.35);
const STEPS_OUT = span(0.47, 0.497);
/** the fourth beat (6 Nov 2026): the circles cross to three people
 *  (PEOPLE), the worst case holds, and the scroll sweeps the dial to
 *  thriving (SWEEP); the CTA last. The Venn never comes */
const PEOPLE = span(0.49, 0.549);
/** the dial follows the scroll (Wilfred, 7 Dec 2026: the run on a clock
 *  got ahead of or behind the reader, overlapped the ask and read as stuck
 *  on a phone). It rests on toxic for half a screen after the people come,
 *  sweeps to thriving across about a screen and a quarter of scroll, eased
 *  at both ends, and rests there for half a screen before the ask. Back up,
 *  it runs back the same way */
const SWEEP = span(0.6, 0.73);
/** the ask comes in, then holds the stage alone for a screen of scroll,
 *  a section of its own (Wilfred, 17 Nov 2026). The hand-off from the
 *  dial runs most of a screen (3 Dec 2026: it was a third, and read as a cut) */
const CTA = span(0.784, 0.879);

/** the three people, hollow, in a row where the team circle was. One
 *  water level fills all three, held to their insides; the level is how far
 *  the dial has swept, nearly empty at toxic and full at thriving. The surface is two slow waves,
 *  calming as the team fills */
// the drawing is the client's own (17 Nov 2026), placed and never redrawn:
// two masks cut from it by scripts/figures/team.py, its lines and the
// inside of each figure, 1280 by 772. The masks say where; the colours
// are the tokens'. Solutions keeps the plain figure in ./people
const TEAM_H = 250;
const TEAM_W = (TEAM_H * 1280) / 772;
const TEAM = { x: FRAME.w / 2 - TEAM_W / 2, y: 56, w: TEAM_W, h: TEAM_H, lines: "/icons/home-team-lines.png", fill: "/icons/home-team-fill.png" };
const WATER = { x0: 100, x1: 540, top: TEAM.y, bottom: TEAM.y + TEAM.h, amp: 4, step: 16 };
/** how full the team is along the sweep: a little water at the toxic end, full at the thriving */
const levelAt = (sweep: number) => lerp(0.05, 1, sweep);
/** where the needle sits along the dial's gradient, 0 at the pink end and
 *  1 at the cyan: the gradient runs across the arc, left to right. The
 *  figures take that colour (Wilfred, 16 Nov 2026) */
const tintAt = (sweep: number) => (1 - Math.cos(sweep * Math.PI)) / 2;
/** the water's outline at a level, its surface at time t (seconds) */
function waterPath(level: number, t: number): string {
  const surface = WATER.bottom - (WATER.bottom - WATER.top + 6) * level;
  const amp = WATER.amp * Math.min(1, (1 - level) * 6);
  let d = `M ${WATER.x0} ${WATER.bottom}`;
  for (let x = WATER.x0; x <= WATER.x1; x += WATER.step) {
    const y = surface + amp * Math.sin(x / 38 + t * 1.4) + amp * 0.6 * Math.sin(x / 21 - t * 2.1);
    d += ` L ${x} ${y.toFixed(2)}`;
  }
  return `${d} L ${WATER.x1} ${WATER.bottom} Z`;
}

/** the dial: the TeamQ section's half circle, one arc from the foot on
 *  the left, toxic, to the foot on the right, thriving */
const GAUGE = { cx: 100, cy: 100, r: 78 };
const GAUGE_ARC = `M ${GAUGE.cx - GAUGE.r} ${GAUGE.cy} A ${GAUGE.r} ${GAUGE.r} 0 0 1 ${GAUGE.cx + GAUGE.r} ${GAUGE.cy}`;

/** how each circle moves, the Circles diagram's numbers. share: how much
 *  of the tether it takes. lag: follow time in --dur units. float: idle
 *  drift in frame units. cycle: radians per second, all slow */
const MOTION: Record<Key, { share: number; lag: number; float: number; cycle: number; phase: number }> = {
  org: { share: 0.6, lag: 2.4, float: 3, cycle: 0.21, phase: 0.0 },
  team: { share: 0.8, lag: 1.6, float: 4, cycle: 0.27, phase: 2.1 },
  ind: { share: 1.0, lag: 1.0, float: 6, cycle: 0.34, phase: 4.2 },
  phys: { share: 0.7, lag: 2.0, float: 4, cycle: 0.24, phase: 1.1 },
};
const TETHER = 32; // five percent of the frame

/** the supplied star, square, set small where the four circles meet. It
 *  follows the pointer on its own short tether and never leaves the lens:
 *  its centre is kept inside every circle by its own half-size */
const STAR_TETHER = 14;
const STAR_LAG = 1.2;

/** TODO(content): the nested circles' key. The team at the top, since it
 *  is the subject; its entry opens up as its circle arrives. The team line
 *  and the two callouts the Circles diagram shows on hover, here always
 *  shown. */
const FOCUS_GEOMETRY: { key: Exclude<Key, "phys">; y: number }[] = [
  // the key reads top to bottom in the order the circles arrive: the
  // enterprise, the individual, the team (Wilfred, 2 Nov 2026)
  { key: "org", y: 362 },
  { key: "ind", y: 126 },
  { key: "team", y: 246 },
];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** smoothstep: eases both ends so the circles settle rather than stop */
const ease = (t: number) => t * t * (3 - 2 * t);
/** where a stretch of the track has got to, eased, 0 before it and 1 after */
const over = (p: number, span: { from: number; to: number }) => ease(clamp((p - span.from) / (span.to - span.from)));

/** the circles at this point of the travel: g is the growth from the dot,
 *  i the individual's arrival, q the team's arrival (the individual rises
 *  with it), e the Venn */
const shapesAt = (e: number, q: number, g: number, i: number): Record<Key, Shape> =>
  Object.fromEntries(
    KEYS.map((k) => {
      // the individual glides up from below the frame, crosses the
      // enterprise's rim and settles at its centre (i); when the team comes
      // it rises to the top (q). The team breathes out from the individual:
      // its ring starts on the individual's own and grows up and out
      const indR = START.ind.r * g;
      const indCy = lerp(lerp(FRAME.h + indR + 24, IND_ALONE.cy, i), START.ind.cy, q);
      const r0 = k === "team" ? lerp(START.ind.r, START.team.r, q) * g : k === "ind" ? indR : START[k].r * g;
      const cy0 = k === "ind" ? indCy : k === "team" ? lerp(IND_ALONE.cy, START.team.cy, q) : START[k].cy;
      return [k, { cx: lerp(START[k].cx, END[k].cx, e), cy: lerp(cy0, END[k].cy, e), r: lerp(r0, END[k].r, e) }];
    }),
  ) as Record<Key, Shape>;

const same = (a: Key[], b: Key[]) => a.length === b.length && a.every((k, i) => k === b[i]);

export function FocusMorph({ words = DEFAULTS.home.focus, cta }: { /** the heads and the key, from the admin */ words?: HomeContent["focus"]; /** the ask at the end of the beat: the tool's title and button */ cta?: { title: string; label: string } }) {
  // the words sit on the geometry: levels in the order enterprise,
  // individual, team
  const FOCUS = FOCUS_GEOMETRY.map((f, i) => ({ ...f, name: words.levels[i]?.name ?? "", label: words.levels[i]?.label ?? "", note: words.levels[i]?.note ?? "" }));
  const root = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRefs = useRef<Partial<Record<Key, SVGGElement | null>>>({});
  const starRef = useRef<SVGGElement>(null);
  const [p, setP] = useState(0);
  const [g, setG] = useState(0);
  // how far the dial has swept, as drawn: it plays by itself between its
  // two anchors, and the scroll only says which one it is headed for
  const [sweep, setSweep] = useState(0);
  const glide = useRef({ to: 0, at: 0, from: 0, t0: 0, span: 0, raf: 0 });
  const [hot, setHot] = useState<Key[]>([]);
  // everything the motion loop touches lives outside React state
  const m = useRef({
    pointer: null as Pt | null, // frame units, from the centre
    target: { x: 0, y: 0 } as Pt,
    cur: Object.fromEntries(KEYS.map((k) => [k, { x: 0, y: 0 }])) as Record<Key, Pt>,
    off: Object.fromEntries(KEYS.map((k) => [k, { x: 0, y: 0 }])) as Record<Key, Pt>, // where each circle is drawn, tether plus float
    star: { x: 0, y: 0 } as Pt,
    e: 0,
    away: 0, // the circles gone, for the call-out
    q: 0,
    i: 0,
    g: 0,
    level: 0, // how full the team is, for the water
    hot: [] as Key[],
  });
  const waterRef = useRef<SVGPathElement>(null);

  // the scroll is the clock. The section is the track and its content
  // pins under the nav (layout.css, "morph"); progress is how far the
  // content has travelled from where it pinned to where the section's
  // content box lets it go, so 0 is the first pinned frame and 1 the last.
  // --q (the team arriving) and --p (the Venn) go on the pinned content,
  // so the heads and the key beside the picture read them too
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const track = el.closest<HTMLElement>(".L-sec");
    const stage = el.closest<HTMLElement>(".L-wrap");
    if (!track || !stage) return;
    let raf = 0;
    const gl = glide.current;
    const read = () => {
      raf = 0;
      const rect = track.getBoundingClientRect();
      const cs = getComputedStyle(track);
      const padTop = parseFloat(cs.paddingTop) || 0;
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 0;
      const travel = rect.height - padTop - padBottom - stage.offsetHeight;
      const next = travel > 0 ? clamp((navH - rect.top - padTop) / travel) : 1;
      // the climb: 0 with the section's top at the foot of the view, 1 pinned
      const enter = clamp((window.innerHeight - rect.top) / Math.max(1, window.innerHeight - navH));
      m.current.g = over(enter, GROW);
      m.current.i = over(next, INDIVIDUAL);
      m.current.q = over(next, ARRIVE);
      m.current.e = over(next, PEOPLE);
      m.current.away = over(next, AWAY);
      // the dial is the scroll's: toxic at rest, the sweep eased at both
      // ends, thriving at rest (7 Dec 2026). Only a real move re-renders
      const at = ease(over(next, SWEEP));
      if (Math.abs(at - gl.at) > 0.0005 || (at !== gl.at && (at === 0 || at === 1))) {
        gl.at = at;
        m.current.level = levelAt(at);
        setSweep(at);
      }
      stage.style.setProperty("--h", over(enter, HEAD).toFixed(4));
      stage.style.setProperty("--c", over(next, CTA).toFixed(4));
      // the ask takes the whole stage (Wilfred, 17 Nov 2026): how far the
      // picture is from the stage's middle, by layout alone, so the CSS
      // can carry it there as the head, the meter and the readout go
      stage.style.setProperty("--fm-dx", `${(stage.clientWidth / 2 - (el.offsetLeft + el.offsetWidth / 2)).toFixed(1)}px`);
      stage.style.setProperty("--fm-dy", `${(stage.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2)).toFixed(1)}px`);
      stage.style.setProperty("--g", m.current.g.toFixed(4));
      stage.style.setProperty("--i", m.current.i.toFixed(4));
      stage.style.setProperty("--q", m.current.q.toFixed(4));
      stage.style.setProperty("--p", m.current.e.toFixed(4));
      stage.style.setProperty("--a", m.current.away.toFixed(4));
      stage.style.setProperty("--k", (over(next, SAY) * (1 - over(next, SAID))).toFixed(4));
      stage.style.setProperty("--s", (over(next, STEPS) * (1 - over(next, STEPS_OUT))).toFixed(4));
      // the same values on the drawing itself: Safari on an iPhone can miss a
      // change to a value an svg only inherits from the page around it, and
      // leave a circle drawn where it was (Tara, 7 Dec 2026). Set here, the
      // drawing is restyled with every frame of the scroll
      const svgEl = svgRef.current;
      if (svgEl) for (const k of ["--g", "--i", "--q", "--p", "--a", "--c"]) svgEl.style.setProperty(k, stage.style.getPropertyValue(k));
      setP(next);
      setG(m.current.g);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(gl.raf);
      gl.raf = 0;
      stage.style.removeProperty("--h");
      stage.style.removeProperty("--g");
      stage.style.removeProperty("--i");
      stage.style.removeProperty("--q");
      stage.style.removeProperty("--p");
      stage.style.removeProperty("--a");
      stage.style.removeProperty("--k");
      stage.style.removeProperty("--s");
      stage.style.removeProperty("--c");
      stage.style.removeProperty("--fm-dx");
      stage.style.removeProperty("--fm-dy");
      const svgEl = svgRef.current;
      if (svgEl) for (const k of ["--g", "--i", "--q", "--p", "--a", "--c"]) svgEl.style.removeProperty(k);
    };
  }, []);

  const i = over(p, INDIVIDUAL);
  const q = over(p, ARRIVE);
  const e = over(p, PEOPLE);
  const joined = i > 0.5;
  const arrived = q > 0.5;
  const people = e > 0.5;
  // the call-out: the circles are away, and the statement is up
  const away = over(p, AWAY) > 0.5;
  const saying = over(p, SAY) > 0.5 && over(p, SAID) < 0.5;
  const stepping = over(p, STEPS) > 0.5 && over(p, STEPS_OUT) < 0.5;
  // the circles hold their nested shape while they fade (no Venn)
  const shapes = shapesAt(0, q, g, i);
  const level = levelAt(sweep);
  // the needle: flat to the left at toxic, flat to the right at thriving,
  // and the scroll between them is its whole travel
  const meterTurn = 180 * sweep;
  // the figures under the picture: the days a team could have back, from
  // the toxic end's to none, and their cost with them
  const lost = lerp(RECOVERABLE, 0, sweep);
  // the dial is at rest on thriving: the cost gives way to the line
  const there = sweep > 0.985;
  // a burst of confetti the moment the team reaches thriving, once each
  // time it gets there (Mike, 9 Dec 2026). Not for reduced motion
  const [burst, setBurst] = useState(0);
  const wasThere = useRef(false);
  useEffect(() => {
    if (there && !wasThere.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setBurst((b) => b + 1);
    wasThere.current = there;
  }, [there]);
  // the ask has the stage: the head, the meter and the readout are gone
  const asking = over(p, CTA) > 0.5;

  /** which circles the pointer is in, against the live positions. Nested:
   *  the innermost only, so the individual wins over the team, the team
   *  over the organization, and the team not before it has arrived. Venn:
   *  every one containing it, so a lens lights both of its circles */
  const hit = (pt: Pt | null): Key[] => {
    if (!pt) return [];
    const s = m.current;
    if (s.e > 0.5 || s.away > 0.5) return [];
    const live = shapesAt(0, s.q, s.g, s.i);
    const x = pt.x + FRAME.w / 2;
    const y = pt.y + FRAME.h / 2;
    const inside = (k: Key, pad = 0) => {
      const c = live[k];
      return Math.hypot(x - (c.cx + s.off[k].x), y - (c.cy + s.off[k].y)) <= c.r + pad;
    };
    for (const k of ["ind", "team", "org"] as const) {
      if (k === "team" && s.q < 0.5) continue;
      if (k === "ind" && s.i < 0.5) continue;
      if (inside(k, 4)) return [k];
    }
    return [];
  };
  const setHotIfChanged = (h: Key[]) => {
    if (!same(h, m.current.hot)) { m.current.hot = h; setHot(h); }
  };
  const toFrame = (ev: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>): Pt => {
    const b = ev.currentTarget.getBoundingClientRect();
    return {
      x: ((ev.clientX - b.left) / b.width) * FRAME.w - FRAME.w / 2,
      y: ((ev.clientY - b.top) / b.height) * FRAME.h - FRAME.h / 2,
    };
  };
  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.pointerType === "touch") return; // a finger is for scrolling; touch taps instead
    const pt = toFrame(ev);
    m.current.pointer = pt;
    const d = Math.hypot(pt.x, pt.y) || 1;
    const k = Math.min(1, d / 260); // farther pointer, firmer pull, until the tether
    m.current.target = { x: (pt.x / d) * TETHER * k, y: (pt.y / d) * TETHER * k };
    setHotIfChanged(hit(pt)); // immediate, so the hover never waits on a frame
  };
  const onLeave = () => {
    m.current.pointer = null;
    m.current.target = { x: 0, y: 0 };
    setHotIfChanged([]);
  };

  // the motion loop: tether and float, written straight to the groups; the
  // star on its own tether, held inside every circle
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // still picture, hover only
    const dur = parseFloat(getComputedStyle(svg).getPropertyValue("--dur")) || 300;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 16; // clamp so a background tab does not lurch on return
      last = now;
      const t = now / 1000;
      const s = m.current;
      for (const k of KEYS) {
        const g = gRefs.current[k];
        if (!g) continue;
        const mo = MOTION[k];
        const c = s.cur[k];
        // exponential follow: the deeper the ring, the longer it takes, frame-rate independent
        const f = 1 - Math.exp(-dt / (dur * mo.lag));
        c.x += (s.target.x * mo.share - c.x) * f;
        c.y += (s.target.y * mo.share - c.y) * f;
        const ox = c.x + Math.sin(t * mo.cycle + mo.phase) * mo.float;
        const oy = c.y + Math.cos(t * mo.cycle * 0.8 + mo.phase) * mo.float;
        s.off[k] = { x: ox, y: oy };
        g.setAttribute("transform", `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);
      }
      const star = starRef.current;
      if (star) {
        const st = s.star;
        const f = 1 - Math.exp(-dt / (dur * STAR_LAG));
        const scale = STAR_TETHER / TETHER;
        st.x += (s.target.x * scale - st.x) * f;
        st.y += (s.target.y * scale - st.y) * f;
        star.setAttribute("transform", `translate(${st.x.toFixed(2)} ${st.y.toFixed(2)})`);
      }
      // the water: its surface moves on its own clock, its level on the scroll's
      const water = waterRef.current;
      if (water && s.e > 0.02) water.setAttribute("d", waterPath(s.level, t));
      if (s.pointer) setHotIfChanged(hit(s.pointer)); // circles drift under a still pointer
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    // only spend frames while the picture is on screen
    const io = new IntersectionObserver(([en]) => (en.isIntersecting ? start() : stop()), { rootMargin: "80px" });
    io.observe(svg);
    return () => { stop(); io.disconnect(); };
  }, []);

  const keyHover = (k: Key) => (ev: React.PointerEvent) => { if (ev.pointerType !== "touch") setHotIfChanged([k]); };
  const on = (k: Key) => hot.includes(k) || undefined;

  return (
    <>
      {/* the left column, centred against the picture: one head, its
          eyebrow and rule fixed and its title alone changing, one for each
          state taking turns, and under it the key, one for each state
          crossfading */}
      <div className="L-fm-side" data-people={people || undefined}>
        <div className="L-head L-fm-head">
          {/* TODO(content): the client's words, 13 Oct. One eyebrow for all three */}
          <div>
            <p className="eyebrow L-eyebrow">{words.eyebrow}</p>
            <div className="L-fm-titles">
              <h2 className="sec L-fm-title L-fm-h0" aria-hidden={arrived || undefined}>{mark(words.titleOthers, "L-hl")}</h2>
              <h2 className="sec L-fm-title L-fm-h1" aria-hidden={!arrived || away || undefined}>{mark(words.titleWe, "L-hl")}</h2>
              <h2 className="sec L-fm-title L-fm-h2 L-fm-in" aria-hidden={!people || asking || undefined}>{mark(words.titleHow ?? "", "L-hl")}</h2>
            </div>
          </div>
        </div>
        {/* two keys in one cell: the enterprise and the individual stack
            as they arrive, then give way to the team alone on the third
            beat (Wilfred, 2 Nov 2026). Neither changes height, so the
            column never moves */}
        <div className="L-fm-key">
          {(["others", "team"] as const).map((which) => (
            <dl className={`L-fm-legend L-fm-legend-3 L-fm-legend-${which} L-fm-out`} key={which} aria-hidden={(which === "team" ? !arrived || away : arrived) || undefined}>
              {FOCUS.filter(({ key: k }) => (which === "team") === (k === "team")).map(({ key: k, name, label, note }) => (
                <div className={`L-fm-item L-fm-item-${k}`} key={k} data-on={on(k)} data-off={(k === "team" ? !arrived : k === "ind" ? !joined || arrived : arrived) || undefined} onPointerEnter={keyHover(k)} onPointerLeave={onLeave}>
                  <dt>{name}</dt>
                  <dd><strong>{label}.</strong> {note}</dd>
                </div>
              ))}
            </dl>
          ))}
          {/* the fourth beat's left side: the dial, its two ends tagged
              and nothing between (the site map, 2 Dec 2026). The figures
              are under the picture, across the section */}
          <div className="L-fm-legend L-fm-meter L-fm-in" aria-hidden={!people || asking || undefined}>
            <span className="L-cap L-fm-dial-name">{words.howLabel.split(" ").map((w, k) => <span key={k}>{w} </span>)}</span>
            <svg className="capacity-gauge L-fm-gauge" viewBox="0 0 200 116" role="img" aria-label={`A dial of the ${words.howLabel.toLowerCase()}, from ${words.dialLow} to ${words.dialHigh}`}>
              {/* the brand's two colours along the arc (Wilfred, 6 Nov 2026): pink
                  at the left end, cyan at the right, blended between */}
              <defs>
                <linearGradient id="fm-gauge-grad" gradientUnits="userSpaceOnUse" x1={GAUGE.cx - GAUGE.r} y1={0} x2={GAUGE.cx + GAUGE.r} y2={0}>
                  <stop offset="0" style={{ stopColor: "var(--accent)" }} />
                  <stop offset="1" style={{ stopColor: "var(--accent-2)" }} />
                </linearGradient>
              </defs>
              <path d={GAUGE_ARC} className="gauge-band" data-on />
              <line className="gauge-needle L-fm-needle" x1={GAUGE.cx - GAUGE.r + 18} y1={GAUGE.cy} x2={GAUGE.cx - GAUGE.r - 14} y2={GAUGE.cy} style={{ transform: `rotate(${meterTurn.toFixed(2)}deg)` }} />
              <text className="L-fm-gauge-end" x={GAUGE.cx - GAUGE.r - 14} y={GAUGE.cy + 14}>{words.dialLow}</text>
              <text className="L-fm-gauge-end" x={GAUGE.cx + GAUGE.r + 14} y={GAUGE.cy + 14} textAnchor="end">{words.dialHigh}</text>
            </svg>
          </div>
        </div>
      </div>

      {/* the sprint beat, alone on the stage after the call-out (the client, notes of 4 Dec 2026) */}
      {words.stepsTitle ? (
        <div className="L-fm-steps" aria-hidden={!stepping || undefined}>
          <p className="L-fm-steps-title">{words.stepsTitle}</p>
          {words.stepsLede ? <p className="L-fm-steps-lede">{words.stepsLede}</p> : null}
          <ol className="L-fm-steps-list">
            {words.steps.map((st) => (
              <li key={st.name}><span className="L-fm-steps-name">{st.name}</span><span className="L-fm-steps-line">{st.line}</span></li>
            ))}
          </ol>
          {words.stepsFoot ? <p className="L-fm-steps-foot">{words.stepsFoot}</p> : null}
          {/* the impact figures under it (Calina, 9 Dec 2026: out of the hero) */}
          {words.proof?.length ? (
            <dl className="L-fm-proof">
              {words.proof.map((pf) => (
                <div key={pf.n + pf.label}>
                  <dt>{pf.n}</dt>
                  <dd>{pf.label}{pf.who ? <span className="L-cap">{pf.who}</span> : null}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      ) : null}
      {/* the call-out, alone on the stage between the circles and the people */}
      {words.callout ? (
        <div className="L-fm-callout" aria-hidden={!saying || undefined}>
          <p className="L-fm-callout-text">{mark(words.callout, "L-hl", "L-hl-2")}</p>
        </div>
      ) : null}

      <div className="L-circ L-fm" ref={root} data-people={people || undefined} data-hot={hot.join(" ") || undefined}>
        <svg
          ref={svgRef}
          className="L-c-svg"
          viewBox={`0 0 ${FRAME.w} ${FRAME.h}`}
          role="img"
          aria-label={saying || stepping ? "" : people ? "Three people, filling with water as the dial moves from toxic to thriving" : arrived ? "Three nested circles: enterprise, team, individual" : joined ? "Two nested circles: enterprise and individual" : "One circle: the enterprise"}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          onClick={(ev) => { const ks = hit(toFrame(ev)); setHotIfChanged(same(ks, m.current.hot) ? [] : ks); }}
        >
          {/* each circle with its fill and labels in one group, so they move together */}
          {KEYS.map((k) => {
            const s = shapes[k];
            const nested = FOCUS.find((f) => f.key === k);
            // the ring: the nested circles' look, fading as the Venn arrives
            const ring = k !== "phys" ? <circle cx={s.cx} cy={s.cy} r={s.r} className={`L-fm-ring L-c-${k} L-fm-out`} /> : null;
            const word = nested ? <text x={s.cx} y={s.cy + (nested.y - START[k].cy)} className={`L-c-t L-c-t-${k} L-fm-out`}>{nested.name}</text> : null;
            return (
              <g key={k} className={`L-fm-g L-fm-g-${k}`} ref={(el) => { gRefs.current[k] = el; }} data-on={on(k)}>
                {/* the hover fill: light, the circle's colour, blending where two circles are both hot */}
                <circle cx={s.cx} cy={s.cy} r={s.r} className="L-fm-fill" />
                {/* the individual grows in on the first beat, the team on the second, each word with its ring */}
                {k === "team" ? <g className="L-fm-arrive">{ring}{word}</g> : k === "ind" ? <g className="L-fm-arrive-ind">{ring}{word}</g> : <>{ring}{word}</>}
              </g>
            );
          })}

          {/* the fourth beat: the client's three people where the team was,
              and one water level through all three, held to their insides */}
          <g className="L-fm-people L-fm-in" aria-hidden={!people || undefined}>
            <defs>
              <mask id="fm-team-fill" maskUnits="userSpaceOnUse" x={TEAM.x} y={TEAM.y} width={TEAM.w} height={TEAM.h}>
                <image href={TEAM.fill} x={TEAM.x} y={TEAM.y} width={TEAM.w} height={TEAM.h} />
              </mask>
              <mask id="fm-team-lines" maskUnits="userSpaceOnUse" x={TEAM.x} y={TEAM.y} width={TEAM.w} height={TEAM.h}>
                <image href={TEAM.lines} x={TEAM.x} y={TEAM.y} width={TEAM.w} height={TEAM.h} />
              </mask>
            </defs>
            {/* a still surface from the scroll; the motion loop moves it */}
            <path ref={waterRef} className="L-fm-water" d={waterPath(level, 0)} mask="url(#fm-team-fill)" />
            <rect className="L-fm-team-lines" x={TEAM.x} y={TEAM.y} width={TEAM.w} height={TEAM.h} mask="url(#fm-team-lines)" />
          </g>
        </svg>

        {/* the end of the beat: the team is full, and the ask follows
            (Wilfred, 6 Nov 2026: the CTA moved up here from the foot of the page) */}
        {cta ? (
          <div className="L-fm-cta" aria-hidden={!asking || undefined}>
            <p className="L-fm-cta-title">{mark(cta.title, "L-hl")}</p>
            {/* every ask lands on Let's talk for now (the client, 3 Dec 2026): no email box opens here */}
            <Link className="btn" href={ROUTES.contact} tabIndex={asking ? undefined : -1}>{cta.label} <span className="arrow">&rarr;</span></Link>
          </div>
        ) : null}
      </div>
      {/* the figures, across the whole section under the picture (Wilfred,
          11 Nov 2026), moving with the needle. A screen reader gets the
          two ends once, said plainly, and not a number on every frame */}
      <div className="L-fm-readouts L-fm-in" aria-hidden={!people || asking || undefined}>
        <div className="L-fm-readout" data-there={there || undefined} style={{ "--r": 1, "--at": `${(tintAt(sweep) * 100).toFixed(1)}%` } as React.CSSProperties}>
          <p className="L-fm-readout-big" aria-hidden="true"><strong>{there ? "0" : fmtDays(lost)} {words.daysUnit}</strong> {words.daysLine}</p>
          <div className="L-fm-readout-cost" aria-hidden="true">
            <p className="L-fm-readout-big L-fm-readout-money"><strong>{money(teamCost(lost))}</strong> {words.moneyLine} <span className="L-fm-readout-note">{words.moneyNote}</span></p>
            <p className="L-fm-readout-big L-fm-readout-wide L-fm-readout-done">{words.doneLine}{burst ? <Confetti key={burst} /> : null}</p>
          </div>
          <p className="L-fm-sr">
            {`${words.dialLow}: ${RECOVERABLE} ${words.daysUnit} ${words.daysLine}, ${money(teamCost(RECOVERABLE))} ${words.moneyLine}. ${words.moneyNote} ${words.dialHigh}: 0 ${words.daysUnit}. ${words.doneLine}`}
          </p>
          {/* the source, set as a citation; TODO(content): the full details, from SAMUH */}
          <p className="L-fm-readout-small L-fm-cite">
            {words.source}
            {words.reportLine ? <> <a className="inline-link" href={words.reportUrl || REPORT.page} target="_blank" rel="noopener noreferrer" tabIndex={people && !asking ? undefined : -1}><cite>{words.reportLine}</cite></a>{words.reportAfter}</> : null}
          </p>
        </div>
      </div>
    </>
  );
}

/** A short burst of confetti from the congratulations line: thirty-odd
 *  slips in the site's three colours fly up and out and fall away in about
 *  a second and a half, then the element is done. Positions and turns are
 *  set once, in the render, from a seeded sequence so they are the same
 *  each time (Mike, 9 Dec 2026). */
const CONFETTI = Array.from({ length: 34 }, (_, k) => {
  const r = (n: number) => { const x = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  return { dx: (r(1) - 0.5) * 520, dy: -(140 + r(2) * 220), turn: (r(3) - 0.5) * 900, delay: r(4) * 120, tone: k % 3, w: 6 + r(5) * 6 };
});

function Confetti() {
  return (
    <span className="L-confetti" aria-hidden="true">
      {CONFETTI.map((c, k) => (
        <i key={k} data-tone={c.tone} style={{ "--dx": `${c.dx.toFixed(0)}px`, "--dy": `${c.dy.toFixed(0)}px`, "--turn": `${c.turn.toFixed(0)}deg`, "--w": `${c.w.toFixed(1)}px`, animationDelay: `${c.delay.toFixed(0)}ms` } as React.CSSProperties} />
      ))}
    </span>
  );
}
