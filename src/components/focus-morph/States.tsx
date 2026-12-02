"use client";

import { useEffect, useRef, useState } from "react";
import type { HomeContent } from "@/lib/content/defaults";

// The team states, home section 3 (2 Dec 2026): a headline in a floating
// circle, the leader's own words under it. The section is a tall track and
// its content pins, as the circles section's does; the scroll is the clock.
//
// Side by side, all three are up together, and at the end their words go
// and the three circles come together as one: the first circle of the
// circles section below. On one column they take turns under the head,
// one circle and its words at a time, and when the third has had its turn
// its words go and its circle makes the same move. The section below is
// pulled up under this one (layout.css) so it is already pinned behind,
// unseen; its circle sits where these land, and it fades in over them
// before they let go. The handover is Who.tsx's, which this replaced.
//
// The circles are HTML, since they hold words, so they are moved and
// scaled by transform and their line is kept at its weight by dividing it
// by the scale (--s, layout.css). Nothing here re-renders on scroll but
// whose turn it is.

/** the circles section's first circle, as shares of its picture's width
 *  and height (its frame is 640 by 440: centre 320, 220, radius 190) */
const ONE = { cx: 0.5, cy: 0.5, r: 190 / 640 };
/** the circles section is pinned behind for this share of a screen before
 *  this one lets go: layout.css pulls it up by as much */
const BEHIND = 0.2;
/** the coming together, as a share of the pinned scroll: side by side
 *  after a screen's hold; on one column after the turns */
const MERGE_WIDE = { from: 0.46, to: 0.8 };
const MERGE_ONE = { from: 0.72, to: 0.88 };
/** on one column the turns share the scroll up to here */
const TURNS = 0.7;
/** the handover, as shares of the stretch the next section is pinned
 *  behind: this head's words go, the next section comes in, then these
 *  circles go */
const WORDS_OUT = { from: 0, to: 0.3 };
const NEXT_IN = { from: 0.3, to: 0.65 };
const GONE = { from: 0.65, to: 0.98 };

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
  const root = useRef<HTMLUListElement>(null);
  // whose turn it is on one column; -1 side by side, where all are up
  const [turn, setTurn] = useState(-1);
  // the circles are one, or on their way: the words are gone
  const [merged, setMerged] = useState(false);
  const count = c.items.length;

  useEffect(() => {
    const list = root.current;
    const track = list?.closest<HTMLElement>(".L-sec");
    const stage = list?.closest<HTMLElement>(".L-wrap");
    if (!list || !track || !stage) return;
    const orbs = Array.from(list.querySelectorAll<HTMLElement>(".L-state-move"));
    const head = stage.querySelector<HTMLElement>(".L-head");
    // the circles section, when it follows this one
    const sib = track.nextElementSibling as HTMLElement | null;
    const next = sib?.matches('.L-s-circles[data-v="morph"]') ? sib : null;
    const nextStage = next?.querySelector<HTMLElement>(".L-wrap");
    const nextPic = next?.querySelector<SVGSVGElement>(".L-c-svg");
    let raf = 0;
    const read = () => {
      raf = 0;
      const rect = track.getBoundingClientRect();
      const cs = getComputedStyle(track);
      const padTop = parseFloat(cs.paddingTop) || 0;
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 0;
      const travel = rect.height - padTop - padBottom - stage.offsetHeight;
      const p = travel > 0 ? clamp((navH - rect.top - padTop) / travel) : 0;
      const one = getComputedStyle(list).gridTemplateColumns.split(" ").length === 1;
      setTurn(one ? Math.min(count - 1, Math.floor((p / TURNS) * count)) : -1);
      // with no circles section below there is nothing to become
      const m = nextStage && nextPic ? over(p, one ? MERGE_ONE : MERGE_WIDE) : 0;
      setMerged(m > 0.4);
      stage.style.setProperty("--m", m.toFixed(4));
      if (!next || !nextStage || !nextPic) return;
      // both stages pin at the same line, so the next picture's place in
      // its stage is where it will be in this one
      const b = nextPic.getBoundingClientRect();
      const ns = nextStage.getBoundingClientRect();
      const to = { x: b.left - ns.left + b.width * ONE.cx, y: b.top - ns.top + b.height * ONE.cy, r: b.width * ONE.r };
      for (const orb of orbs) {
        const at = placeIn(orb, stage);
        const w = orb.offsetWidth || 1;
        const s = lerp(1, (to.r * 2) / w, m);
        orb.style.transform = `translate(${((to.x - at.x - w / 2) * m).toFixed(2)}px, ${((to.y - at.y - w / 2) * m).toFixed(2)}px) scale(${s.toFixed(4)})`;
        orb.style.setProperty("--s", s.toFixed(4));
      }
      // how long the next section has been pinned, against the stretch it
      // is pinned behind this one
      const nr = next.getBoundingClientRect();
      const t = clamp((navH - nr.top - (parseFloat(getComputedStyle(next).paddingTop) || 0)) / (BEHIND * window.innerHeight));
      next.style.setProperty("--who-x", over(t, NEXT_IN).toFixed(4));
      next.toggleAttribute("data-who-wait", t < NEXT_IN.to);
      list.style.opacity = (1 - over(t, GONE)).toFixed(3);
      // side by side the head holds until the next head takes its place;
      // on one column the circle lands where the head is, so it goes first
      if (head) head.style.opacity = (one ? 1 - m : 1 - over(t, WORDS_OUT)).toFixed(3);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
      stage.style.removeProperty("--m");
      list.style.removeProperty("opacity");
      head?.style.removeProperty("opacity");
      for (const orb of orbs) { orb.style.removeProperty("transform"); orb.style.removeProperty("--s"); }
      next?.style.removeProperty("--who-x");
      next?.removeAttribute("data-who-wait");
    };
  }, [count]);

  return (
    <ul className="L-states" ref={root} data-merged={merged || undefined}>
      {c.items.map((it, i) => {
        const on = turn < 0 || turn === i;
        return (
          <li className="L-state" key={it.name} data-on={on || undefined} aria-hidden={!on || merged || undefined}>
            {/* moved by the scroll; the circle inside drifts on its own slow cycle */}
            <div className="L-state-move">
              <div className="L-state-orb"><h3>{it.name}</h3></div>
            </div>
            <p>&ldquo;{it.quote}&rdquo;</p>
          </li>
        );
      })}
    </ul>
  );
}
