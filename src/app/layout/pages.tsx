"use client";

import { useGlobalWords } from "@/components/site/GlobalWords";
import { useEffect, useRef, useState } from "react";

import Image from "next/image";
import Link from "next/link";
import type { PageId } from "@/lib/layout";
import { ROUTES, SHOW_CASES } from "@/lib/site";
import "@/components/contact/contact.css";
import { StartEmail } from "@/components/start/StartEmail";
import { ContactForm } from "@/components/contact/ContactForm";
import { ReportCard, rich, useScrollReveal } from "@/app/layout/sections";
import { BarChart, CHART_FACTORS } from "@/components/science/BarChart";
import { ProcessFigure, StageFigure } from "@/components/process-figure/ProcessFigure";
import type { PoseId } from "@/components/process-figure/figures";
import { DEFAULTS, type AboutContent, type ContactContent, type GlobalContent, type ProcessContent, type SolutionsContent, type StartContent } from "@/lib/content/defaults";

/** The words the admin's Content tab edits, passed down from the server.
 *  Without them a page shows the defaults, which are the same words. */
export interface PageCopy {
  global?: GlobalContent;
  about?: AboutContent;
  process?: ProcessContent;
  solutions?: SolutionsContent;
  contact?: ContactContent;
  /** the email box's words, shown on /contact too */
  start?: StartContent;
}

/**
 * The pages behind the nav, composed from docs/scope.md and docs/brief.md.
 * Copy is confirmed material or draft written from the introduction deck
 * and the brief, marked draft where it needs SAMUH's sign-off. No figures,
 * no invented endorsements. Same shared classes as the home sections so the frame
 * dials (alignment, width, spacing, rules, numbers) apply here too.
 */

const stay = (e: React.MouseEvent) => e.preventDefault();

export function Frame({ label, tall }: { label: string; tall?: boolean }) {
  return <div className={`ph${tall ? " ph-tall" : ""}`}>{label}</div>;
}

function PageHead({ n, kicker, title, lede, art, children }: { n: string; kicker: string; title: string; lede?: string; /** a drawing behind the head (The Science's sketch, Wilfred, 17 Nov 2026) */ art?: string; /** under the lede */ children?: React.ReactNode }) {
  return (
    <section className="L-sec L-page-head" data-n={n} data-art={art ? "" : undefined} style={art ? ({ "--head-art": `url(${art})` } as React.CSSProperties) : undefined}>
      <div className="L-wrap">
        <div className="L-head">
          <span className="L-n">{n}</span>
          <div>
            <p className="eyebrow L-eyebrow">{kicker}</p>
            <h1 className="display L-page-title">{title}</h1>
            {lede ? <p className="lede">{lede}</p> : null}
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

function Sec({ n, kicker, title, children, id, cls, extra, h1, reveal }: { /** fades up as it scrolls into view, as the home's sections do */ reveal?: boolean; n: string; kicker: React.ReactNode; title: string; children: React.ReactNode; id?: string; cls?: string; /** under the title, in the head */ extra?: React.ReactNode; /** the page's own title: an h1 */ h1?: boolean }) {
  const H = h1 ? "h1" : "h2";
  const secRef = useRef<HTMLElement>(null);
  const noRef = useRef<HTMLElement>(null);
  useScrollReveal(reveal ? secRef : noRef);
  return (
    <section className={`L-sec L-sec-h${cls ? ` ${cls}` : ""}`} id={id} data-n={n} ref={secRef} data-reveal={reveal || undefined}>
      <div className="L-wrap">
        <div className="L-head">
          <span className="L-n">{n}</span>
          <div>
            <p className="eyebrow L-eyebrow">{kicker}</p>
            <H className="sec">{title}</H>
          </div>
          {extra}
        </div>
        {children}
      </div>
    </section>
  );
}

/** A page's own questions, at its foot: the home FAQ's list, one open at
 *  a time. Every answer is in the HTML whether open or not, and the route
 *  carries the same items as FAQPage structured data (16 Nov 2026). */
function Faq({ n, c, reveal }: { reveal?: boolean; n: string; c: { kicker: string; title: string; items: { q: string; a: string }[] } }) {
  if (!c.items.length) return null;
  return (
    <Sec n={n} kicker={c.kicker} title={c.title} id="faq" reveal={reveal}>
      <div className="L-faq">
        {c.items.map(({ q, a }, i) => (
          <details className="L-faq-item" key={q} name="faq" open={i === 0 || undefined}>
            <summary className="L-faq-q">
              <span>{rich(q)}</span>
              <span className="L-faq-mark" aria-hidden>+</span>
            </summary>
            <p className="L-faq-a">{rich(a)}</p>
          </details>
        ))}
      </div>
    </Sec>
  );
}

/* ------------------------------------------------------------------ */

// the traced pose the page morphs between (scripts/figures), one per stage,
// in the order of the words in the content layer (the icons of 17 Nov 2026)
const STAGE_ART: [string, PoseId | null][] = [
  ["/icons/discover-icon-samuh.png", "discover"],
  ["/icons/align-icon-samuh.png", "align"],
  ["/icons/co-create-icon-samuh.png", "cocreate"],
  ["/icons/ritualize-icon-samuh.png", "ritualize"],
];

/** The stage the reader is on. On the editorial columns at desktop width
 *  the four stages share one place, with the stage's figure beside its
 *  words and its name under the section's title, and the reader picks one
 *  on the timeline. The scroll is theirs: the section was pinned and the
 *  scroll stepped through the stages (17 Nov 2026) until Wilfred took the
 *  hold off on 18 Nov 2026. `live` is off where the figure is not shown (a
 *  phone): the stage is picked the same way there, one at a time, and
 *  carries its own art under the timeline (Wilfred, 18 Nov 2026). */
/** of the view's height: the scroll each stage holds for at desktop width
 *  (the track's tail in layout.css is four of these) */
const STAGE_STEP = 1;

function useStages(listRef: React.RefObject<HTMLElement | null>, figRef: React.RefObject<HTMLElement | null>) {
  const [st, setSt] = useState({ active: 0, started: false, live: false });
  const picked = useRef<number | null>(null);
  const kickRef = useRef<() => void>(() => {});
  useEffect(() => {
    const root = listRef.current, fig = figRef.current;
    if (!root || !fig) return;
    const body = root.closest<HTMLElement>(".L-exec-pin");
    let raf = 0;
    const tick = () => {
      raf = 0;
      // the stage is the one picked on the timeline, the first until then;
      // once one is picked the eyebrow says Our process
      const active = picked.current ?? 0, started = picked.current !== null;
      if (!body || fig.offsetParent === null) {
        // a phone: no figure beside the words, the stage has its own. The
        // stages hold under the nav and the scroll walks the line, one
        // stage per stretch of scroll (Wilfred, 3 Dec 2026)
        const track = root.closest<HTMLElement>(".L-exec-stages"), pin = track?.querySelector<HTMLElement>(".L-stage-pin");
        let at = active, began = started;
        if (track && pin && getComputedStyle(pin).position === "sticky") {
          const n = Math.max(1, track.querySelectorAll(".L-stage").length);
          const top = parseFloat(getComputedStyle(pin).top) || 0;
          const run = track.offsetHeight - pin.offsetHeight;
          const progress = run > 0 ? Math.min(1, Math.max(0, (top - track.getBoundingClientRect().top) / run)) : 0;
          at = Math.min(n - 1, Math.floor(progress * n));
          began = progress > 0;
        }
        setSt((p) => (p.active === at && p.started === began && !p.live ? p : { active: at, started: began, live: false }));
        return;
      }
      // the stage's line and verb under the title sit level with the timeline (Wilfred, 17 Nov 2026)
      const rail = body.querySelector<HTMLElement>(".L-stage-rail"), now = body.closest("section")?.querySelector<HTMLElement>(".L-stage-now");
      const head = now?.parentElement;
      if (rail && now && head) {
        const natural = now.getBoundingClientRect().top - head.getBoundingClientRect().top - parseFloat(getComputedStyle(now).marginTop);
        const want = rail.getBoundingClientRect().top - body.getBoundingClientRect().top;
        now.style.setProperty("--now-gap", `${Math.max(28, Math.round(want - natural))}px`);
      }
      // desktop: the section holds under the nav and the scroll walks the
      // four stages, a full view each (Wilfred, 9 Dec 2026: half a view went by in one swipe), then lets go (the client, notes of
      // 4 Dec 2026; it was picked on the timeline from 18 Nov)
      const track = body.parentElement;
      let at = active, began = started;
      if (track && getComputedStyle(body).position === "sticky") {
        const n = Math.max(1, root.querySelectorAll(".L-stage").length);
        const gone = body.getBoundingClientRect().top - track.getBoundingClientRect().top;
        at = Math.max(0, Math.min(n - 1, Math.floor(gone / (window.innerHeight * STAGE_STEP))));
        began = gone > 4;
      }
      setSt((p) => (p.active === at && p.started === began && p.live ? p : { active: at, started: began, live: true }));
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    kickRef.current = kick;
    const ro = new ResizeObserver(kick);
    ro.observe(root);
    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("scroll", kick); window.removeEventListener("resize", kick); };
  }, [listRef, figRef]);
  /** a step on the timeline: its stage is shown in place. On a phone,
   *  where the scroll walks the line, the page scrolls to that stage */
  const pick = (i: number) => {
    const smooth = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    // desktop, held: scroll to where that stage holds on the track
    const body = listRef.current?.closest<HTMLElement>(".L-exec-pin"), rail = body?.parentElement;
    if (body && rail && figRef.current?.offsetParent !== null && getComputedStyle(body).position === "sticky") {
      const hold = rail.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(body).top);
      window.scrollTo({ top: hold + (i + 0.4) * window.innerHeight * STAGE_STEP, behavior: smooth });
      return;
    }
    const track = listRef.current?.closest<HTMLElement>(".L-exec-stages"), pin = track?.querySelector<HTMLElement>(".L-stage-pin");
    if (track && pin && getComputedStyle(pin).position === "sticky") {
      const n = Math.max(1, track.querySelectorAll(".L-stage").length);
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      const run = track.offsetHeight - pin.offsetHeight;
      const y = window.scrollY + track.getBoundingClientRect().top - top + run * ((i + 0.5) / n);
      window.scrollTo({ top: y, behavior: smooth });
      return;
    }
    picked.current = i;
    kickRef.current();
  };
  return { ...st, pick };
}

/** The four stages of an Executive Team Sprint, in the body of its section
 *  (Wilfred, 11 Nov 2026): the section keeps its own head, The main
 *  offering. On the editorial columns at desktop width the stage's figure
 *  is under the section's title (StageHeadFigure) and the stages come in
 *  one at a time beside it; narrower, each stage carries its own figure.
 *  `how` is still the nav's anchor. */
function Stages({ figures, c, tag, listRef, figRef, stage, button }: { /** the sprint's button, at the foot of the held part on a phone */ button?: string; figures?: boolean; /** over the timeline where the section's eyebrow does not say it (a phone) */ tag?: string; c: SolutionsContent["stages"]; listRef: React.RefObject<HTMLDivElement | null>; figRef: React.RefObject<HTMLSpanElement | null>; stage: { active: number; started: boolean; live: boolean; pick: (i: number) => void } }) {
  const items = c.items.slice(0, STAGE_ART.length);
  const last = items.length - 1;
  const [icon, pose] = STAGE_ART[Math.min(stage.active, STAGE_ART.length - 1)];
  const pick = stage.pick;
  return (
    <div className="L-exec-stages L-assess-anchor" id="how" data-live={stage.live ? "" : undefined} data-picked={stage.started ? "" : undefined} style={{ "--stages": items.length } as React.CSSProperties}>
      {/* the part that holds while the scroll walks the stages on a phone */}
      <div className="L-stage-pin">
      {/* the four steps on a line (Wilfred, 17 Nov 2026): shown where the stages
          swap in place; the stages themselves are the list under it */}
      <div className="L-stage-bar">
        {tag ? <p className="eyebrow L-eyebrow L-stage-tag">{tag}</p> : null}
        {/* each step is a button, its dot and its word (Wilfred, 18 Nov 2026) */}
        <ol className="L-stage-rail">
          {items.map((st, i) => (
            <li key={st.verb} data-on={i === stage.active ? "" : undefined} data-done={i < stage.active ? "" : undefined}>
              <button type="button" aria-current={i === stage.active ? "step" : undefined} onClick={() => pick(i)}>{st.verb}</button>
            </li>
          ))}
        </ol>
      </div>
      <div className="L-stage-row" ref={listRef}>
        {/* the active stage's figure, beside its words: one figure that morphs from stage to stage */}
        <span className="L-stage-fig" ref={figRef} aria-hidden>
          {figures && pose ? <StageFigure pose={pose} /> : <Image src={icon} alt="" width={240} height={240} sizes="240px" />}
        </span>
        <ol className="L-stage-list">
          {items.map((st, i) => {
            const [icon, pose] = STAGE_ART[i];
            return (
              <li key={st.verb} className="L-stage" data-on={i === stage.active ? "" : undefined}>
                <div className="L-stage-text">
                  {st.when ? <p className="eyebrow L-eyebrow L-stage-line">{st.when}</p> : null}
                  <h3 className="sec L-stage-verb">{st.verb}</h3>
                  <div className="L-stage-copy">
                    <p className="L-mid">{st.body}</p>
                    {/* the keepers line closes the last stage, in its block, so it
                        comes and goes with Ritualize (Wilfred, 16 Nov 2026) */}
                    {i === last && c.keepers ? <p className="L-mid L-stages-keepers">{c.keepers}</p> : null}
                  </div>
                </div>
                <span className="L-stage-art" aria-hidden>
                  {figures && pose ? (
                    <ProcessFigure pose={pose} from={i ? STAGE_ART[i - 1][1] ?? undefined : undefined} />
                  ) : (
                    <Image src={icon} alt="" width={336} height={336} sizes="240px" />
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {/* on a phone the sprint's button sits at the foot of the held part, in view
          through every stage (Wilfred, 9 Dec 2026) */}
      {button ? <Link className="btn L-stage-pin-cta" href={talkAbout("executive-sprints")}>{button}</Link> : null}
      </div>
    </div>
  );
}

/** Contact, with the form's dropdown opened on what the button was under
 *  (Wilfred, 17 Nov 2026). The keys are the form's interests in the content layer. */
const talkAbout = (key: "executive-sprints" | "self-guided" | "supported" | "orgq" | "workshops") => `${ROUTES.contact}?interest=${key}`;
/** the delivery options, in order: Guided, Supported, Self-guided */
const TIER_KEYS = ["executive-sprints", "supported", "self-guided"] as const;

/** The active stage's line and verb, under the section's title (Wilfred,
 *  17 Nov 2026): a copy for the eye, where the stages swap in place. The
 *  stage's own line and verb stay in the list for a screen reader. */
function StageHeadLabel({ c, active, button }: { c: SolutionsContent["stages"]; active: number; /** the sprint's button, under the stage's name where the section is pinned */ button?: string }) {
  const st = c.items[Math.min(active, c.items.length - 1)];
  if (!st) return null;
  return (
    <span className="L-stage-now">
      <span className="L-kick-swap" key={st.verb} aria-hidden>
        {st.when ? <span className="eyebrow L-eyebrow L-stage-line">{st.when}</span> : null}
        <span className="L-stage-verb">{st.verb}</span>
      </span>
      {button ? <Link className="btn L-stage-cta" href={talkAbout("executive-sprints")}>{button}</Link> : null}
    </span>
  );
}

/** A tabbed block the scroll walks (the client, notes of 4 Dec 2026: the
 *  delivery options change as the page scrolls, not on a click). The block
 *  holds under the nav while a stretch of scroll per option goes by, the
 *  option in view following it; a tab scrolls to its stretch. Where the
 *  hold is off (a short screen) the tabs pick as before. */
function useScrollPick(ref: React.RefObject<HTMLDivElement | null>, n: number, onIndex: (i: number) => void) {
  useEffect(() => {
    const track = ref.current, pin = track?.firstElementChild as HTMLElement | null;
    if (!track || !pin) return;
    let raf = 0;
    const tick = () => {
      raf = 0;
      if (getComputedStyle(pin).position !== "sticky") return;
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      const run = track.offsetHeight - pin.offsetHeight;
      const p = run > 0 ? Math.min(1, Math.max(0, (top - track.getBoundingClientRect().top) / run)) : 0;
      onIndex(Math.min(n - 1, Math.floor(p * n)));
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", kick); window.removeEventListener("resize", kick); };
  }, [ref, n, onIndex]);
  return (i: number) => {
    const track = ref.current, pin = track?.firstElementChild as HTMLElement | null;
    if (track && pin && getComputedStyle(pin).position === "sticky") {
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      const run = track.offsetHeight - pin.offsetHeight;
      const y = window.scrollY + track.getBoundingClientRect().top - top + run * ((i + 0.5) / n);
      window.scrollTo({ top: y, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    onIndex(i);
  };
}

/** A row of tabs over one panel at a time (Wilfred, 16 Nov 2026): the two
 *  tiers, the three assessments. Every panel is in the HTML; the ones not
 *  picked are hidden. Arrow keys move along the row. */
function Tabs({ base, label, items, active, onPick }: { base: string; label: string; items: { tag: string; name: string; id?: string }[]; active: number; onPick: (i: number) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (active + d + items.length) % items.length;
    onPick(n);
    row.current?.querySelectorAll<HTMLElement>('[role="tab"]')[n]?.focus();
  };
  return (
    <div className="L-tabs" role="tablist" aria-label={label} ref={row} onKeyDown={key}>
      {items.map((it, i) => (
        <button key={it.name} type="button" role="tab" id={it.id ?? `${base}-tab-${i}`} className="L-tab L-assess-anchor" aria-selected={i === active} aria-controls={`${base}-panel-${i}`} tabIndex={i === active ? 0 : -1} onClick={() => onPick(i)}>
          {it.tag ? <span className="L-tab-tag">{it.tag}</span> : null}
          <span className="L-tab-name">{it.name}</span>
        </button>
      ))}
    </div>
  );
}

/** Solutions (sitemap of 11 Nov 2026, docs/sprint-solutions.md): one page
 *  in sections, each with an id the nav dropdown lands on. Team sprints
 *  first: Executive Team Sprints with the four stages of a sprint, then
 *  the two tiers on the platform, then the assessments, then keynotes and
 *  workshops. The tiers and the assessments are tabs, one panel at a time,
 *  under the same head beside as every other section (Wilfred, 16 Nov
 *  2026). All of it is in the HTML from the start. */
function Solutions({ figures, c = DEFAULTS.solutions }: { figures?: boolean; c?: SolutionsContent; /** the email box's words */ s?: StartContent }) {
  const TIERS = c.tiers.items;
  const ASSESS = c.assess.items;
  const [tier, setTier] = useState(0);
  const tiersRef = useRef<HTMLDivElement>(null);
  const pickTier = useScrollPick(tiersRef, TIERS.length, setTier);
  const [measure, setMeasure] = useState(0);
  // LeadQ, TeamQ and OrgQ walked by the scroll as the delivery options are (Wilfred, 9 Dec 2026)
  const assessRef = useRef<HTMLDivElement>(null);
  const pickMeasure = useScrollPick(assessRef, ASSESS.length, setMeasure);
  const pickMeasureRef = useRef(pickMeasure);
  pickMeasureRef.current = pickMeasure;
  const stagesRef = useRef<HTMLDivElement>(null);
  const figRef = useRef<HTMLSpanElement>(null);
  const stage = useStages(stagesRef, figRef);
  // a link to #leadq, #teamq or #orgq opens that assessment's tab
  useEffect(() => {
    const pick = (hash: string) => {
      const i = ASSESS.findIndex((it) => `#${it.door}` === hash);
      // after the browser's own jump to the anchor, on to that tab's stretch of scroll
      if (i >= 0) requestAnimationFrame(() => pickMeasureRef.current(i));
    };
    pick(window.location.hash);
    const onHash = () => pick(window.location.hash);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href*="#"]');
      if (a) pick(new URL(a.href, window.location.href).hash);
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener("hashchange", onHash); document.removeEventListener("click", onClick); };
  }, [ASSESS]);
  return (
    <>
      <PageHead n="01" kicker={c.head.kicker} title={c.head.title} lede={c.head.lede} art="/solutions-hero-sketch.png">
        {/* the LeadQ ask (the client, notes of 4 Dec 2026). Every ask lands on Let's talk for now, LeadQ picked */}
        {c.head.cta ? (
          <div className="L-head-ask">
            {c.head.ctaLine ? <p className="L-mid">{c.head.ctaLine}</p> : null}
            <Link className="btn" href={`${ROUTES.contact}?interest=leadq`}>{c.head.cta} <span className="arrow">&rarr;</span></Link>
          </div>
        ) : null}
      </PageHead>
      {/* the main offering leads (Wilfred, 11 Nov 2026), set as the stages
          under it are: the head beside, the words in the column. A sales
          conversation: no checkout, no price, and no button, the nav has it */}
      <Sec n="02" kicker={<span className="L-kick-swap" key={stage.started ? "p" : "o"}>{stage.started && c.exec.processTag ? c.exec.processTag : c.exec.tag}</span>} title={c.exec.name} id="sprints" extra={<StageHeadLabel c={c.stages} active={stage.active} button={c.exec.button} />}>
        {/* no longer pinned: the reader scrolls on and picks a stage on the timeline (Wilfred, 18 Nov 2026) */}
        {/* who it is for, what you get and what it includes, above the held
            part: only the stages hold while the scroll walks them (7 Dec 2026) */}
        <div className="L-exec-copy" id="executive-sprints">
          <dl className="L-exec-meta">
            <div><dt>{c.assess.rowWho}</dt><dd>{c.exec.who}</dd></div>
            <div><dt>{c.assess.rowGet}</dt><dd>{c.exec.get}</dd></div>
            {c.exec.includes ? <div><dt>{c.exec.includesLabel}</dt><dd>{c.exec.includes}</dd></div> : null}
          </dl>
        </div>
        <div className="L-exec-track">
          <div className="L-exec-pin">
            <Stages figures={figures} c={c.stages} tag={c.exec.processTag} listRef={stagesRef} figRef={figRef} stage={stage} button={c.exec.button} />
          </div>
        </div>
        {/* the sprint's button under the stages where they are a column (a phone); pinned, it is under the stage's name */}
        {c.exec.button ? <Link className="btn L-exec-cta" href={talkAbout("executive-sprints")}>{c.exec.button}</Link> : null}
        {SHOW_CASES ? (
          <div className="L-cases">
            <p className="L-big">{c.cases.title}</p>
            <p className="L-mid">{c.cases.lede}</p>
            <div className="L-voices L-voices-grid">
              {c.cases.items.map((k) => (
                <figure className="card L-quote" key={k.who}>
                  <span className="card-tag">{k.who} &middot; {k.span}</span>
                  <dl className="L-case-stats">
                    <div className="L-stat"><dt className="L-stat-n">{k.n1}</dt><dd className="L-cap">{k.l1}</dd></div>
                    <div className="L-stat"><dt className="L-stat-n">{k.n2}</dt><dd className="L-cap">{k.l2}</dd></div>
                  </dl>
                  <blockquote>{k.quote}</blockquote>
                  <figcaption className="L-cap">{k.by}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ) : null}
      </Sec>
      <Sec n="02" kicker={c.tiers.kicker} title={c.tiers.title} id="platform" cls="L-sec-pick" extra={<>
        {c.tiers.note ? <p className="L-sub L-head-note">{c.tiers.note}</p> : null}
        {/* the open tier's button, under the head where the columns sit side by side (Wilfred, 18 Nov 2026) */}
        {c.tiers.button && TIER_KEYS[tier] ? <Link className="btn L-tier-cta-head" href={talkAbout(TIER_KEYS[tier])}>{c.tiers.button}</Link> : null}
      </>}>
        <div className="L-scrollpick" ref={tiersRef} style={{ "--n": TIERS.length } as React.CSSProperties}>
        <div className="L-tabbed L-scrollpick-pin">
        {/* the tabs carry the names only; each option's line is its first row (Wilfred, 9 Dec 2026) */}
        <Tabs base="tier" label={c.tiers.kicker} items={TIERS.map((t) => ({ tag: "", name: t.name }))} active={tier} onPick={pickTier} />
        {TIERS.map((t, i) => (
          <div className="L-panel" role="tabpanel" id={`tier-panel-${i}`} aria-labelledby={`tier-tab-${i}`} hidden={i !== tier} key={t.name}>
            {t.what ? <p className="L-panel-what">{t.what}</p> : null}
            <dl className="L-rows">
              {t.tag ? <div><dt>{c.tiers.rowHow ?? DEFAULTS.solutions.tiers.rowHow}</dt><dd>{t.tag}</dd></div> : null}
              <div><dt>{c.tiers.rowWho}</dt><dd>{t.who}</dd></div>
              <div><dt>{c.tiers.rowGet}</dt><dd>{t.get}</dd></div>
              {c.tiers.rows.map((r) => (
                <div key={r.label}><dt>{r.label}</dt><dd>{[r.a, r.b][i]}</dd></div>
              ))}
            </dl>
            {c.tiers.button && TIER_KEYS[i] ? <Link className="btn L-tier-cta" href={talkAbout(TIER_KEYS[i])}>{c.tiers.button}</Link> : null}
          </div>
        ))}
        </div>
        </div>
      </Sec>
      <Sec n="03" kicker={c.assess.kicker} title={c.assess.title} id="assess" cls="L-sec-pick" extra={<>
        {c.assess.note ? <p className="L-sub L-head-note">{c.assess.note}</p> : null}
        {/* the open assessment's button, under the head as the tiers' is (Wilfred, 18 Nov 2026) */}
        {ASSESS[measure] ? (ASSESS[measure].door === "orgq" ? (
          <Link className="btn L-tier-cta-head" href={talkAbout("orgq")}>{ASSESS[measure].button}</Link>
        ) : (
          // every ask lands on Let's talk for now (the client, 3 Dec 2026): no email box opens here
          <Link className="btn L-tier-cta-head" href={ROUTES.contact}>{ASSESS[measure].button}</Link>
        )) : null}
      </>}>
        <div className="L-scrollpick" ref={assessRef} style={{ "--n": ASSESS.length } as React.CSSProperties}>
        <div className="L-tabbed L-scrollpick-pin">
        {c.assess.lede ? <p className="L-mid">{c.assess.lede}</p> : null}
        <Tabs base="assess" label={c.assess.kicker} items={ASSESS.map((it) => ({ tag: it.tag, name: it.name, id: it.door }))} active={measure} onPick={pickMeasure} />
        {ASSESS.map((it, i) => (
          <div className="L-panel" role="tabpanel" id={`assess-panel-${i}`} aria-labelledby={it.door} hidden={i !== measure} key={it.name}>
            <p className="L-panel-price">{it.price}</p>
            <p className="L-panel-what">{it.what}</p>
            {it.more ? <p className="L-mid">{it.more}</p> : null}
            <dl className="L-rows">
              <div><dt>{c.assess.rowWho}</dt><dd>{it.who}</dd></div>
              <div><dt>{c.assess.rowGet}</dt><dd>{it.get}</dd></div>
            </dl>
            {it.door === "orgq" ? (
              <Link className="btn L-tier-cta" href={talkAbout("orgq")}>{it.button}</Link>
            ) : (
              <Link className="btn L-tier-cta" href={ROUTES.contact}>{it.button}</Link>
            )}
          </div>
        ))}
        </div>
        </div>
      </Sec>
      <Sec n="04" kicker={c.workshops.kicker} title={c.workshops.title} id="workshops">
        {c.workshops.lead ? <p className="L-panel-what">{c.workshops.lead}</p> : null}
        {c.workshops.body ? <p className="L-mid L-workshops-body">{c.workshops.body}</p> : null}
        <dl className="L-rows">
          {c.workshops.formats.map((f) => (
            <div key={f.name}><dt>{f.name}</dt><dd>{f.line}</dd></div>
          ))}
        </dl>
        {c.workshops.button ? <Link className="btn L-workshops-cta" href={talkAbout("workshops")}>{c.workshops.button}</Link> : null}
      </Sec>
      <Faq n="05" c={c.faq} />
    </>
  );
}

/* ------------------------------------------------------------------ */

/** The Science, was Methodology (Wilfred, 16 Nov 2026; the page id is
 *  still "process", the route is /science): the science alone, then
 *  the ask. The path of three sprints is off the page. The four stages of
 *  a sprint are on Solutions (Stages). */
/** The sprint's four stages as one line across the page: a dot and the
 *  stage on each step, its when over its name, its line under. The Science
 *  shows it (the client, notes of 4 Dec 2026); the words are Solutions'
 *  stages, so they are edited in one place. */
function SprintFlow({ items }: { items: { verb: string; when: string; body: string }[] }) {
  return (
    <ol className="L-flow">
      {items.map((st) => (
        <li className="L-flow-step" key={st.verb}>
          {st.when ? <span className="eyebrow L-eyebrow L-flow-when">{st.when}</span> : null}
          <span className="L-flow-name">{st.verb}</span>
          <span className="L-flow-line">{st.body}</span>
        </li>
      ))}
    </ol>
  );
}

function Process({ c = DEFAULTS.process, g = DEFAULTS.global, stages = DEFAULTS.solutions.stages }: { c?: ProcessContent; g?: GlobalContent; /** the sprint's stages, from Solutions */ stages?: SolutionsContent["stages"] }) {
  const { figures } = g;
  return (
    <>
      <PageHead n="01" kicker={c.head.kicker} title={c.head.title} lede={c.head.lede} art="/science-hero-sketch.png" />
      <Sec n="02" kicker={c.science.kicker} title={c.science.title} id="science" cls="L-sci" reveal>
        <p className="L-mid">{c.science.p1}</p>
        <p className="L-mid">{c.science.p2}</p>
        {/* the three figures as bullets under the paragraphs, the number
            in the accent (16 Nov 2026) */}
        <ul className="L-sci-list">
          {c.science.stats.map((st) => (
            <li key={st.n}><strong className="L-sci-n">{st.n}</strong> {st.label}</li>
          ))}
        </ul>
      </Sec>
      <Sec n="03" kicker={c.mhq.kicker} title={c.mhq.title} id="mhq" cls="L-sci" reveal>
        <p className="L-mid">{c.mhq.lede}</p>
        <dl className="L-dims">
          {c.mhq.items.map((it) => (
            <div className="L-dim" key={it.name}>
              <dt>{it.name}</dt>
              <dd>{it.line}</dd>
            </div>
          ))}
        </dl>
      </Sec>
      {/* the two Sapien Labs graphs Jake chose, redrawn in the brand, one
          under the other (16 Nov 2026), then the report they come from */}
      <Sec n="04" kicker={c.env.kicker} title={c.env.title} id="research" cls="L-sci" reveal>
        <p className="L-mid">{c.env.p1}</p>
        {c.env.p2 ? <p className="L-mid">{c.env.p2}</p> : null}
        <div className="L-charts">
          <BarChart n={figures.one} title={c.env.chart1Title} note={c.env.chart1Note} chart={CHART_FACTORS} />
          {/* Figure 2 is off until the client sends its replacement graphs (notes of 4 Dec 2026) */}
          <p className="L-cap L-chart-source">{c.env.source}</p>
        </div>
        {/* no tag on the card here: the section's eyebrow already says
            the research */}
        <ReportCard report={g.report} noTag />
        <div className="cta-row L-stages-cta">
          <Link className="btn" href={ROUTES.start}>{c.science.ctaPrimary} <span className="arrow">&rarr;</span></Link>
          <Link className="btn btn-secondary" href={ROUTES.solutions}>{c.science.ctaSecondary}</Link>
        </div>
      </Sec>
      {/* the sprint, with the client's line over it (notes of 4 Dec 2026) */}
      <Sec n="05" kicker={c.sprint.kicker} title={c.sprint.title} id="sprint" cls="L-sci" reveal>
        {c.sprint.lede ? <p className="L-mid">{c.sprint.lede}</p> : null}
        <SprintFlow items={stages.items} />
        <div className="cta-row">
          <Link className="btn btn-secondary" href={`${ROUTES.solutions}#sprints`}>{c.science.ctaSecondary}</Link>
        </div>
      </Sec>
      <Faq n="06" c={c.faq} reveal />
    </>
  );
}

/* ------------------------------------------------------------------ */

function Insights() {
  return (
    <>
      <PageHead n="01" kicker="The education layer" title="Insights." lede="Foundations, articles, video and research in one feed. Start with the foundations if the argument is new to you." />
      <Sec n="02" kicker="Research · distinct treatment" title="Sapien Labs Work Culture Report">
        <div className="L-research-card card">
          <Frame label="Report cover" />
          <div>
            <span className="card-tag">Research · in partnership with Sapien Labs</span>
            <p className="L-mid">The research spine of the site. How the conditions people work in relate to how they feel and how they function, read across countries and industries, and what that means for the teams inside a multi-team organization.</p>
            <a href="#" className="inline-link" onClick={stay}>Read the report</a>
          </div>
        </div>
      </Sec>
      <Sec n="03" kicker="Latest" title="From the feed">
        <div className="L-feed">
          {[
            ["Foundations", "Capacity", "Why teams leak performance", "The environment, not the effort. The argument in one sitting."],
            ["Article", "Rituals", "What a ritual is, and is not", "A repeatable practice the team owns, against a meeting nobody asked for."],
            ["Video", "Measurement", "Reading a TeamQ report", "Thirteen factors, thirteen practices, and the one number that matters."],
            ["Foundations", "Team practices", "The four conditions of a team environment", "Social, autonomous, meaningful, healthy. What each looks like on a Tuesday."],
            ["Article", "Team practices", "Feedback as a practice", "How one leadership team turned the hardest conversation into a habit."],
            ["Video", "Rituals", "Ninety days, one ritual", "What changes when a team commits to a single practice and measures it."],
          ].map(([k, topic, title, stand], i) => (
            <article className="card L-post" key={i}>
              <Frame label={k === "Video" ? "Video still · YouTube or Vimeo embed" : "Illustration"} />
              <span className="card-tag">{k} · {topic}</span>
              <h3>{title}</h3>
              <p>{stand}</p>
              <span className="L-cap">Samuh · draft · {k === "Video" ? "watch" : "read"} time</span>
            </article>
          ))}
        </div>
        <p className="L-cap">Email is offered after the content, never before it.</p>
      </Sec>
    </>
  );
}

/* ------------------------------------------------------------------ */

// headshots: the 141px ones from the current samuh.work until the client
// sends proper ones; Jake's is his own, sent 14 October 2026. The files
// and the words are in the content layer now, editable in the admin.
// The team comes first and one person to a row (Wilfred, 5 Nov 2026), so
// the people are the page's most prominent thing. What we believe closes
// the page (Wilfred, 6 Nov 2026)
// A bio opens on its first paragraph, and a button under it opens the rest
// (Jake, 17 Nov 2026: too much shown for each person at first; Wilfred,
// 20 Nov 2026: the whole first paragraph, not three lines of it). The whole
// bio stays in the page, so a crawler and a screen reader's find still
// reach it; the closed state is CSS's
function Person({ name, role, bio, about, photo }: AboutContent["team"]["members"][number]) {
  const [open, setOpen] = useState(false);
  const { people } = useGlobalWords();
  const paras = (about ?? "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const id = `bio-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <article className="L-person">
      {photo ? <Image className="L-person-photo" src={photo} alt={name} width={141} height={141} /> : <Frame label="Photo" />}
      <div className="L-person-text">
        <span className="L-person-name">{name}</span>
        <span className="L-cap">{role}</span>
        <div className="L-person-bio" id={id} data-open={open || undefined}>
          {paras.length ? paras.map((x, i) => <p key={i}>{x}</p>) : <p>{bio}</p>}
        </div>
        {paras.length > 1 ? (
          <button type="button" className="L-person-more" aria-expanded={open} aria-controls={id} aria-label={`${open ? people.less : people.more} about ${name}`} onClick={() => setOpen((v) => !v)}>
            {open ? people.less : people.more}
          </button>
        ) : null}
      </div>
    </article>
  );
}

function About({ c = DEFAULTS.about }: { c?: AboutContent }) {
  return (
    <>
      <PageHead n="01" kicker={c.head.kicker} title={c.head.title} lede={c.head.lede} />
      <Sec n="02" kicker={c.team.kicker} title={c.team.title} id="team">
        <div className="L-team">
          {c.team.members.map((m) => <Person key={m.name} {...m} />)}
        </div>
      </Sec>
      {/* the logo under the head and the words in the content column, at the
          line the bios keep (Wilfred, 18 Nov 2026) */}
      <Sec n="03" kicker={c.partner.kicker} title={c.partner.title} cls="L-sec-still" extra={<Image className="L-partner-logo" src="/sapien-labs.png" alt="Sapien Labs" width={820} height={240} sizes="200px" />}>
        <div className="L-partner">
          <div>
            <p className="L-mid">{c.partner.p1}</p>
            <p className="L-mid">{c.partner.p2}</p>
          </div>
        </div>
      </Sec>
      <Sec n="04" kicker={c.believe.kicker} title={c.believe.title}>
        <p className="L-big">{c.believe.big}</p>
        <p className="L-mid">{c.believe.p1}</p>
        <p className="L-mid">{c.believe.p2}</p>
      </Sec>
    </>
  );
}

/* ------------------------------------------------------------------ */

/** Let's talk (Wilfred, 5 Nov 2026): the call back form, then the free
 *  assessment's email box as the CTA at the foot. The direct details are
 *  in the footer's Talk to us column.
 *  6 Nov 2026: the form is two sentences in the display type, so it is the
 *  page head, and the whole of it fits one screen. Under the assessment, the email box
 *  first and the line under it. */
function Contact({ c = DEFAULTS.contact, s = DEFAULTS.start }: { c?: ContactContent; s?: StartContent }) {
  return (
    <>
      {/* set as the assessment under it is (Wilfred, 11 Nov 2026): the head
          beside, the form in the column, so it reads as a form to fill in */}
      <Sec n="01" kicker={c.head.kicker} title={c.head.title} cls="contact-sec" h1>
        <ContactForm c={c.form} />
      </Sec>
      <Sec n="02" kicker={c.assess.kicker} title={c.assess.title} cls="contact-assess" id="assess">
        <StartEmail c={s.form} talk={false} />
        <p className="L-mid contact-assess-line">{c.assess.line}</p>
      </Sec>
    </>
  );
}

/* ------------------------------------------------------------------ */

export function Page({ id, figures, content }: { id: PageId; figures?: boolean; /** the admin's words; the defaults without them */ content?: PageCopy }) {
  switch (id) {
    case "solutions": return <Solutions figures={figures} c={content?.solutions} s={content?.start} />;
    case "process": return <Process c={content?.process} g={content?.global} stages={content?.solutions?.stages} />;
    case "insights": return <Insights />;
    case "about": return <About c={content?.about} />;
    case "contact": return <Contact c={content?.contact} s={content?.start} />;
    default: return null;
  }
}
