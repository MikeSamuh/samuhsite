// SAMUH layout options.
//
// The style is locked (see LOCKED_HASH). This file describes what can still
// move: the stage behind the page, the frame the page sits in, and how each
// of the twelve home sections is composed. Three named layouts, A, B and C,
// are presets over those choices and the client can mix from there.
//
// Same rules as tokens.ts: nothing outside this file carries a layout value,
// and every choice has a short id so the URL hash records the whole state.

import {
  BACKGROUNDS,
  parseComboHash,
  type BackdropId,
  type Combo,
} from "./tokens";

/* ------------------------------------------------------------------ */
/* The locked style                                                    */
/* ------------------------------------------------------------------ */

// Mike's link, 25 September 2026: Magenta leads, Steel cyan second,
// Marcellus headings with Inter, Gilda Display captions, heavy lines at
// x1.25, unblur in, glow on hover. The background is the one thing left
// open, so it is a dial here.
export const LOCKED_HASH =
  // captions in the eyebrow's face, IBM Plex Mono, not Gilda Display (Wilfred, 16 Nov 2026)
  "#modern.void.pink-magenta.cyan-steel.marcellus.heavy.scale-125.unblur.glow";

export function lockedCombo(bg: BackdropId): Combo {
  const c = parseComboHash(LOCKED_HASH);
  return { ...c, bg: BACKGROUNDS.find((b) => b.id === bg) ?? c.bg };
}

/* ------------------------------------------------------------------ */
/* Frame                                                               */
/* ------------------------------------------------------------------ */

export interface Opt<Id extends string = string> {
  id: Id;
  name: string;
  note?: string;
}

export type AlignId = "align-left" | "align-center";
export type WidthId = "width-narrow" | "width-standard" | "width-wide";
export type SpacingId = "space-tight" | "space-regular" | "space-airy";
export type NavId = "nav-bar" | "nav-centered" | "nav-minimal" | "nav-menu";
export type DividerId = "rule-hairline" | "rule-none" | "rule-heavy";
export type NumbersId = "numbers-on" | "numbers-off";
export type HeadsId = "heads-on" | "heads-off";
export type ButtonId = "btn-filled" | "btn-rounded" | "btn-outline";
export type ViewId = "desktop" | "tablet" | "phone";
export type CompId = "comp-editorial" | "comp-keynote" | "comp-cinema";

export const ALIGNS: Opt<AlignId>[] = [
  { id: "align-left", name: "Left", note: "Headings and copy start at the left edge of the column. The editorial default." },
  { id: "align-center", name: "Centered", note: "Everything centred on the column. Calmer, more like a keynote." },
];

export const WIDTHS: (Opt<WidthId> & { px: number })[] = [
  { id: "width-narrow", name: "Narrow", px: 960, note: "A reading column. Long lines never happen." },
  { id: "width-standard", name: "Standard", px: 1120, note: "What the style picker used." },
  { id: "width-wide", name: "Wide", px: 1320, note: "Room for three and four columns. Needs the big screen." },
];

export const SPACINGS: (Opt<SpacingId> & { scale: number })[] = [
  { id: "space-tight", name: "Tight", scale: 0.7, note: "Sections close together. More on a screen." },
  { id: "space-regular", name: "Regular", scale: 1, note: "One clear beat between sections." },
  { id: "space-airy", name: "Airy", scale: 1.45, note: "Each section gets its own screen. Slow and confident." },
];

export const NAVS: Opt<NavId>[] = [
  { id: "nav-bar", name: "Bar", note: "Logo left, links and the button right, a hairline under." },
  { id: "nav-centered", name: "Centered", note: "Logo in the middle, links either side." },
  { id: "nav-minimal", name: "Minimal", note: "Logo, an Explore button that opens the full-page menu, and Get started." },
  { id: "nav-menu", name: "Menu", note: "Logo centered, hamburger on the left, a full-screen menu drops down. Bold links." },
];

export const DIVIDERS: Opt<DividerId>[] = [
  { id: "rule-hairline", name: "Hairline", note: "A thin rule between sections." },
  { id: "rule-none", name: "None", note: "Space does the separating." },
  { id: "rule-heavy", name: "Heavy", note: "The fat rule, in the accent, between sections." },
];

export const BUTTONS: Opt<ButtonId>[] = [
  { id: "btn-filled", name: "Filled", note: "Solid accent, soft corners. What the style picker showed." },
  { id: "btn-rounded", name: "Rounded", note: "Solid accent, full pill." },
  { id: "btn-outline", name: "Outline", note: "A lined rectangle, square corners, accent text. Fills on hover." },
];

export const HEADS: Opt<HeadsId>[] = [
  { id: "heads-on", name: "On", note: "Number, kicker and title above (or beside) each section." },
  { id: "heads-off", name: "Off", note: "Sections open straight on their content. In Editorial the margin column goes too." },
];

export const NUMBERS: Opt<NumbersId>[] = [
  { id: "numbers-off", name: "Off", note: "No section numbers. The default since 25 September." },
  { id: "numbers-on", name: "On", note: "01 to 12 beside each section heading." },
];

// Composition: how a section is built, beyond the frame dials. Editorial
// runs a margin column with the section head beside the content, like a
// well-set report. Keynote gives every section its own screen, centred,
// one idea at a time. Cinema alternates full-bleed contrast bands with big
// numbers and edge-to-edge imagery.
export const COMPS: Opt<CompId>[] = [
  { id: "comp-editorial", name: "Editorial", note: "Section heads sit in a margin column beside the content. Numbered, hairlined, a report you want to read." },
  { id: "comp-keynote", name: "Keynote", note: "One idea per screen. Each section fills the view, centred, with a slide counter. No rules." },
  { id: "comp-cinema", name: "Cinema", note: "Full-bleed contrast bands, big section numbers, imagery to the edges, heavy strokes." },
];

export const VIEWS: (Opt<ViewId> & { px: number })[] = [
  { id: "desktop", name: "Desktop", px: 1440 },
  { id: "tablet", name: "Tablet", px: 834 },
  { id: "phone", name: "iPhone", px: 390 },
];

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */

// The sitemap from docs/scope.md. Home is the twelve sections below; the
// rest are composed in pages.tsx from confirmed material and visible TODOs.
// "start" is the fork behind Get started (LeadQ, TeamQ, OrgQ, log in), not
// in the nav. Its page is src/app/(site)/start, not pages.tsx.

// "process" is the Methodology page (6 Nov 2026). Only the route, the names
// and the labels changed: the id and the content key stay "process" so
// anything the team saved in the admin under content:process survives
export type PageId = "home" | "solutions" | "process" | "insights" | "about" | "contact" | "start";

export interface PageDef {
  id: PageId;
  name: string;
  nav: boolean;
  note: string;
}

export const PAGES: PageDef[] = [
  { id: "home", name: "Home", nav: true, note: "The argument, then conversion." },
  { id: "solutions", name: "Solutions", nav: true, note: "One page in sections: team sprints and how one runs, the assessments, keynotes and workshops." },
  { id: "process", name: "The Science", nav: true, note: "The science, with Sapien Labs. Was Methodology; /science." },
  { id: "insights", name: "Insights", nav: true, note: "Foundations, articles, video and research in one filterable feed. Research gets its own weight." },
  { id: "about", name: "About", nav: true, note: "About SAMUH, the team, Sapien Labs in the body. Partners TBA." },
  { id: "contact", name: "Contact", nav: true, note: "Form plus calendar booking, contact details." },
  { id: "start", name: "Get started", nav: false, note: "The fork: LeadQ, TeamQ, OrgQ, or log in. The assessments run on the platform, not here." },
];

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

export type SectionId =
  | "hero" | "thesis" | "meaning" | "who" | "circles" | "aspire" | "research"
  | "voices" | "case" | "tool" | "cards" | "equation" | "faq" | "offer" | "start";

export interface SectionDef {
  id: SectionId;
  n: number;
  title: string;
  /** the scope note, for the rail. Not shown on the page */
  intent: string;
  /** the eyebrow above the title, on the page. Site copy, draft */
  kicker?: string;
  /** one line under the title. Site copy, draft. *word* takes the accent */
  sub?: string;
  /** every variant id is prefixed with the section id so hashes stay unique */
  variants: Opt[];
  /** renders only when a draft's order names it; frozen drafts without an order never pick it up */
  optIn?: boolean;
}

export const SECTIONS: SectionDef[] = [
  {
    id: "hero", n: 1, title: "Hero video",
    intent: "Muted looping preview, full video on click. Supplied by SAMUH.",
    variants: [
      { id: "hero-split", name: "Split", note: "Copy left, video right." },
      { id: "hero-centered", name: "Copy first", note: "Copy centred, video below." },
      { id: "hero-video", name: "Video first", note: "Video full width on top, copy below." },
      { id: "hero-over", name: "Copy over video", note: "The video in the column, copy laid over its lower left, like a poster." },
      { id: "hero-cinema", name: "Cinema", note: "Video behind the copy, full width." },
    ],
  },
  {
    id: "thesis", n: 2, title: "Thesis statement",
    intent: "The problem SAMUH solves. Shares the screen with the hero. Carries the Sapien Labs association.",
    variants: [
      { id: "thesis-under", name: "Under hero", note: "A strip at the foot of the hero, no scroll stop." },
      { id: "thesis-band", name: "Band", note: "Its own short section." },
    ],
  },
  {
    id: "meaning", n: 3, title: "What SAMUH means",
    intent: "One sentence, because the word raises a question.",
    variants: [
      { id: "meaning-line", name: "One line", note: "A single centred sentence." },
      { id: "meaning-aside", name: "Aside", note: "Small, beside a rule, like a footnote that got promoted." },
      { id: "meaning-block", name: "Block", note: "The full entry beside a rule, its own section right under the thesis." },
    ],
  },
  {
    id: "who", n: 15, kicker: "Who we work with", title: "Leaders, then teams and organizations", optIn: true,
    intent: "Leaders, then teams and organizations, ahead of the circles. On the home since the sitemap of 11 November 2026; two beats since 16 November.",
    variants: [
      { id: "who-cards", name: "Team states", note: "Cards: a team's state in the leader's own voice, and a line on what is ahead. On the home since 2 December 2026." },
      { id: "who-morph", name: "People, then the dot", note: "Pinned: one person, then the whole organization, then they fall into the dot the circles grow from." },
    ],
  },
  {
    id: "circles", kicker: "Where others focus", n: 4, title: "Where we focus",
    intent: "Team, individual, organization. Establishes teams as the subject.",
    variants: [
      { id: "circles-nested", name: "Nested", note: "The organization houses the team, the team houses the individual." },
      { id: "circles-morph", name: "Nested, then the Venn", note: "The nested circles, and as you scroll they become four overlapping circles, Cognitive, Relational, Emotional and Physical, with SAMUH at the centre. Takes the Aspirational section's place too." },
      { id: "circles-row", name: "Row", note: "Three circles side by side, each with a line under." },
      { id: "circles-stack", name: "Stacked", note: "Three short bands, one per circle." },
    ],
  },
  {
    id: "aspire", kicker: "What a team like this looks like", n: 5, title: "Aspirational moment",
    intent: "Core competencies. Imagery or a framing that makes you want to lead a team like this.",
    variants: [
      { id: "aspire-image", name: "Image band", note: "Full-width image with the statement over it." },
      { id: "aspire-columns", name: "Columns", note: "Statement, then the competencies in columns." },
      { id: "aspire-statement", name: "Statement", note: "Type only, very large." },
    ],
  },
  {
    id: "research", kicker: "The research", n: 6, title: "The research claim",
    intent: "One research-backed statement, links to the Sapien Labs report. Wording not landed.",
    variants: [
      { id: "research-statement", name: "Statement", note: "The line, then the link." },
      { id: "research-card", name: "Card", note: "In a panel with the Sapien Labs credit." },
      { id: "research-quote", name: "Pull quote", note: "Set as a quotation with a heavy rule." },
    ],
  },
  {
    id: "voices", kicker: "In their words", n: 7, title: "Testimonials",
    intent: "Trust before proof.",
    variants: [
      { id: "voices-carousel", name: "Carousel", note: "One large italic quote at a time, name and role under it, the client's mark below. Arrows and dots." },
      { id: "voices-grid", name: "Grid", note: "Three at once." },
      { id: "voices-strip", name: "Strip", note: "A row that scrolls sideways." },
    ],
  },
  {
    id: "case", kicker: "In practice", n: 8, title: "Case Studies",
    intent: "Snippet plus link. Likely anonymised.",
    variants: [
      { id: "case-card", name: "Card", note: "A panel with the snippet and the link." },
      { id: "case-split", name: "Split", note: "Image one side, snippet the other." },
      { id: "case-inline", name: "Inline", note: "One line and a link, no panel." },
    ],
  },
  {
    id: "tool", kicker: "Explore TeamQ", n: 9, title: "See how TeamQ thinks",
    intent: "Visitor adjusts team environment factors, sees estimated productive days lost update live.",
    variants: [
      { id: "tool-card", name: "Card", note: "Sliders and result in one panel." },
      { id: "tool-split", name: "Split", note: "Sliders left, the number right and large." },
      { id: "tool-bleed", name: "Full bleed", note: "Edge to edge, on a contrast band." },
    ],
  },
  {
    id: "cards", kicker: "Start a thought exercise", n: 10, title: "Metaphor cards",
    intent: "Illustrated team archetypes to self-identify with. Sits after the data so it reads as insight.",
    variants: [
      { id: "cards-grid", name: "Grid", note: "Four across." },
      { id: "cards-strip", name: "Strip", note: "A row that scrolls sideways." },
      { id: "cards-list", name: "List", note: "One per row, illustration beside the text." },
      { id: "cards-rotate", name: "One at a time", note: "A single card, illustration beside the text, rotating through the set every few seconds." },
      { id: "cards-gallery", name: "Gallery", note: "Image only. Click to zoom in, answer three reflection prompts, send them to Samuh, see what others said." },
      { id: "cards-one", name: "One card, one question", note: "A single card, a different one each visit. How does this relate to your team, one box, send. Then a thank you, the next card, and the door to a conversation." },
    ],
  },
  {
    id: "equation", kicker: "How it adds up", n: 11, title: "The SAMUH equation",
    intent: "Visual section.",
    variants: [
      { id: "equation-centered", name: "Centered", note: "The equation on its own, large." },
      { id: "equation-split", name: "Split", note: "The equation one side, the explanation the other." },
    ],
  },
  {
    id: "faq", n: 13, kicker: "FAQ", title: "Questions we get asked", optIn: true,
    intent: "Ten questions a cold visitor asks before they book a call. Added 14 October 2026, working draft only.",
    variants: [
      { id: "faq-list", name: "List", note: "Questions down the page, each opens on click." },
    ],
  },
  {
    id: "offer", n: 14, kicker: "What we offer", title: "Where to start", optIn: true,
    intent: "The closing block above the footer: assessments, sprints, workshops, each a link into Solutions. Added after the call of 6 November 2026.",
    variants: [
      { id: "offer-lines", name: "Lines", note: "Three lines, each a link." },
    ],
  },
  {
    id: "start", n: 12, title: "Get Started",
    intent: "Entry to the intake assessment. May move off the homepage.",
    variants: [
      { id: "start-band", name: "Band", note: "A contrast band with the button." },
      { id: "start-form", name: "Inline form", note: "The first question, right here." },
      { id: "start-split", name: "Split", note: "Statement one side, the two calls to action the other." },
    ],
  },
];

export const OFF = "off";

/* ------------------------------------------------------------------ */
/* The layout                                                          */
/* ------------------------------------------------------------------ */

export interface Layout {
  bg: BackdropId;
  align: Opt<AlignId>;
  width: (typeof WIDTHS)[number];
  spacing: (typeof SPACINGS)[number];
  nav: Opt<NavId>;
  divider: Opt<DividerId>;
  numbers: Opt<NumbersId>;
  heads: Opt<HeadsId>;
  buttons: Opt<ButtonId>;
  comp: Opt<CompId>;
  /** preview width; in the hash only when not desktop, so links open at the size they were made */
  view: ViewId;
  /** which page the frame shows; in the hash only when not home */
  page: PageId;
  /** variant id per section, or "off" */
  sections: Record<SectionId, string>;
}

export interface Preset {
  id: string;
  letter: string;
  name: string;
  note: string;
  hash: string;
}

// Three starting points. Wilfred guides these; the client mixes from them.
export const PRESETS: Preset[] = [
  {
    id: "a",
    letter: "A",
    name: "Editorial",
    note: "Left aligned, standard column, a hairline between sections. Reads like a well-set report.",
    hash: "#void.comp-editorial.align-left.width-standard.space-regular.nav-bar.rule-hairline.numbers-off.btn-outline.hero-video.thesis-under.meaning-aside.circles-nested.aspire-columns.research-statement.voices-carousel.case-card.tool-split.cards-gallery.equation-split.start-band",
  },
  {
    id: "b",
    letter: "B",
    name: "Keynote",
    note: "Centred, narrow, airy, no rules. One idea per screen, like a talk.",
    hash: "#void.comp-keynote.align-center.width-narrow.space-airy.nav-menu.rule-none.numbers-off.hero-centered.thesis-band.meaning-line.circles-nested.aspire-statement.research-quote.voices-carousel.case-inline.tool-card.cards-strip.equation-centered.start-split",
  },
  {
    id: "c",
    letter: "C",
    name: "Cinema",
    note: "Wide and tight, video behind the hero, full-bleed bands, heavy rules. The boldest of the three.",
    hash: "#void.comp-cinema.align-left.width-wide.space-tight.nav-minimal.rule-heavy.numbers-off.hero-cinema.thesis-under.meaning-line.circles-nested.aspire-image.research-card.voices-carousel.case-split.tool-bleed.cards-rotate.equation-centered.start-form",
  },
];

export interface Feedback {
  date: string;
  title: string;
  quote: string;
  /** a link into the layout tool, when the note came with one */
  hash?: string;
}

export const FEEDBACK: Feedback[] = [
  {
    date: "27 September",
    title: "Editorial it is",
    quote:
      "1. We like editorial\n2. Testimonial should auto scroll\n3. Metaphor cards:\n    a. Remove text\n    b. Desired functionality: click > zoom in to the image > reflection prompts > option to submit answers to us > see what others said?",
  },
  {
    date: "25 September",
    title: "Style locked",
    quote:
      "I like the new cyans, I swapped and made pink the primary:\n#modern.void.pink-magenta.cyan-steel.marcellus.caption-gilda.heavy.scale-125.unblur.glow.gather\n\nHere are the fonts we like;\n- Manrope / Inter\n- Marcellus / Inter",
  },
];

export const DEFAULT_LAYOUT: Layout = parseLayoutHash(PRESETS[0].hash);

export function layoutHash(l: Layout): string {
  const secs = SECTIONS.map((s) => l.sections[s.id]).join(".");
  const view = l.view === "desktop" ? "" : `.${l.view}`;
  const page = l.page === "home" ? "" : `.page-${l.page}`;
  const heads = (l.heads.id === "heads-on" ? "" : `.${l.heads.id}`) + (l.buttons.id === "btn-filled" ? "" : `.${l.buttons.id}`);
  return `#${l.bg}.${l.comp.id}.${l.align.id}.${l.width.id}.${l.spacing.id}.${l.nav.id}.${l.divider.id}.${l.numbers.id}${heads}.${secs}${view}${page}`;
}

export function sameLayout(a: Layout, b: Layout): boolean {
  return layoutHash({ ...a, view: "desktop", page: "home" }) === layoutHash({ ...b, view: "desktop", page: "home" });
}

/**
 * Reads a hash back into a layout. Order does not matter. A section with no
 * token falls back to its first variant; "<section>-off" hides it.
 */
export function parseLayoutHash(hash: string): Layout {
  const parts = hash.replace(/^#/, "").split(".").filter(Boolean);
  const l: Layout = {
    bg: "void",
    align: ALIGNS[0],
    width: WIDTHS[1],
    spacing: SPACINGS[1],
    nav: NAVS[0],
    divider: DIVIDERS[0],
    numbers: NUMBERS[0],
    heads: HEADS[0],
    buttons: BUTTONS[0],
    comp: COMPS[0],
    view: "desktop",
    page: "home",
    sections: Object.fromEntries(SECTIONS.map((s) => [s.id, s.variants[0].id])) as Record<SectionId, string>,
  };
  for (const id of parts) {
    if (BACKGROUNDS.some((b) => b.id === id)) { l.bg = id as BackdropId; continue; }
    const al = ALIGNS.find((x) => x.id === id); if (al) { l.align = al; continue; }
    const wd = WIDTHS.find((x) => x.id === id); if (wd) { l.width = wd; continue; }
    const sp = SPACINGS.find((x) => x.id === id); if (sp) { l.spacing = sp; continue; }
    const nv = NAVS.find((x) => x.id === id); if (nv) { l.nav = nv; continue; }
    const dv = DIVIDERS.find((x) => x.id === id); if (dv) { l.divider = dv; continue; }
    const nm = NUMBERS.find((x) => x.id === id); if (nm) { l.numbers = nm; continue; }
    const cp = COMPS.find((x) => x.id === id); if (cp) { l.comp = cp; continue; }
    const hd = HEADS.find((x) => x.id === id); if (hd) { l.heads = hd; continue; }
    const bt = BUTTONS.find((x) => x.id === id); if (bt) { l.buttons = bt; continue; }
    const vw = VIEWS.find((x) => x.id === id); if (vw) { l.view = vw.id; continue; }
    if (id.startsWith("page-")) {
      const pg = PAGES.find((x) => x.id === id.slice(5)); if (pg) { l.page = pg.id; continue; }
    }
    const sec = SECTIONS.find((s) => id.startsWith(`${s.id}-`));
    if (sec) {
      if (id === `${sec.id}-${OFF}` || sec.variants.some((v) => v.id === id)) l.sections[sec.id] = id;
    }
  }
  return l;
}

/** "Editorial on Void", or "Custom on Synapse" when it matches no preset */
export function layoutName(l: Layout): string {
  const bg = BACKGROUNDS.find((b) => b.id === l.bg)?.name ?? l.bg;
  const p = PRESETS.find((x) => sameLayout(parseLayoutHash(x.hash), { ...l, bg: parseLayoutHash(x.hash).bg }));
  return `${p ? p.name : "Custom"} on ${bg}`;
}

export function layoutVars(l: Layout): React.CSSProperties {
  return {
    "--width-px": `${l.width.px}px`,
    "--space": String(l.spacing.scale),
  } as React.CSSProperties;
}
