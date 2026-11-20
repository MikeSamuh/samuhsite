// What the Content tab shows for each page: the sections, the fields, and
// the words beside them. Every key here must exist in DEFAULTS; a check at
// module load catches drift between the two.

import { DEFAULTS, type PageKey } from "./defaults";

export type FieldType = "text" | "textarea" | "image" | "url";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  help?: string;
  /** a soft limit: the editor counts against it, it never blocks a save */
  max?: number;
}

export interface ListDef {
  key: string;
  label: string;
  type: "list";
  help?: string;
  /** what one item is called in the add button, for example "question" */
  itemName: string;
  fields: FieldDef[];
}

export type AnyFieldDef = FieldDef | ListDef;

export interface SectionSchema {
  key: string;
  label: string;
  note?: string;
  fields: AnyFieldDef[];
}

export interface PageSchema {
  id: PageKey;
  name: string;
  note: string;
  /** where to see it, for the preview link */
  path: string;
  sections: SectionSchema[];
}

const MARKERS = "Wrap words in *asterisks* for the pink, ~tildes~ for the cyan.";

const t = (key: string, label: string, help?: string): FieldDef => ({ key, label, type: "text", help });
const ta = (key: string, label: string, help?: string, max?: number): FieldDef => ({ key, label, type: "textarea", help, max });
const img = (key: string, label: string, help?: string): FieldDef => ({ key, label, type: "image", help });
const url = (key: string, label: string, help?: string): FieldDef => ({ key, label, type: "url", help });
const list = (key: string, label: string, itemName: string, fields: FieldDef[], help?: string): ListDef => ({ key, label, type: "list", itemName, fields, help });

export const SCHEMA: PageSchema[] = [
  {
    id: "home",
    name: "Home",
    note: "The argument, then the ask. Ten sections.",
    path: "/",
    sections: [
      { key: "hero", label: "Hero", note: "Over the film", fields: [t("title", "Headline", MARKERS), ta("lede", "Lede", "The line under the headline. Leave empty for none"), t("ctaPrimary", "Primary button"), t("ctaSecondary", "Secondary button")] },
      { key: "thesis", label: "Thesis", note: "The performance tax line, below the circles", fields: [ta("text", "The line", MARKERS)] },
      { key: "dictionary", label: "What Samuh means", fields: [t("word", "Word"), t("pronunciation", "Pronunciation"), t("origin", "Part of speech and origin"), ta("definition", "Definition", "Asterisks around the part to colour")] },
      { key: "who", label: "Who we work with", note: "Two beats: one person, then the whole organization, then the circles. Each beat's title is its line", fields: [t("kicker", "Eyebrow"), list("items", "Beats", "beat", [t("name", "Beat", "Not shown on the page"), ta("title", "Title", "Asterisks around the part to colour pink, tildes for cyan. A new line breaks the title")], "Leaders, then teams and organizations. Keep two, in this order"), ta("coaches", "Coaches and consultants line", "Leave empty for none"), t("coachesLink", "Its link text", "Goes to Contact")] },
      { key: "focus", label: "The overlooked performance driver", note: "Two nested circles become three, a call-out, then three people filling up as the meter climbs through six steps", fields: [t("eyebrow", "Eyebrow"), t("titleOthers", "Title, first state", MARKERS), t("titleWe", "Title, second state", MARKERS), ta("callout", "Call-out before the third state", "Tildes around the words to colour cyan. Leave empty for none"), t("titleHow", "Title, third state", MARKERS), t("howLabel", "Meter label"), ta("howLine", "Line under the meter"), t("daysLine", "After the days figure"), t("moneyLine", "After the money figure"), list("steps", "The six steps", "step", [t("label", "Label"), ta("line", "Line")], "Distressed, struggling, enduring, managing, succeeding, thriving. Keep six. The numbers are in code"), ta("source", "Source line under the readout"), list("levels", "The three circles", "level", [t("name", "Name"), t("label", "Label"), ta("note", "Note")], "In this order: enterprise, individual, team. Keep three")] },
      { key: "tool", label: "TeamQ", note: "The section head, and the call-out between the tool and the cards", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("pitch", "Pitch under the tool", "Leave empty for none"), t("callout", "Call-out line", "Above the button, between the tool and the cards"), t("cta", "Call-out button")] },
      { key: "voices", label: "Testimonials", note: "The quotes themselves are under Site-wide", fields: [t("kicker", "Eyebrow"), t("title", "Title")] },
      { key: "case", label: "Case study", fields: [t("kicker", "Eyebrow"), t("title", "Title"), t("tag", "Tag line"), t("line", "Headline"), list("stats", "Figures", "figure", [t("n", "Number"), t("label", "Label")], "Only figures SAMUH has supplied in writing"), t("cta", "Download link")] },
      { key: "faq", label: "FAQ", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Questions", "question", [t("q", "Question"), ta("a", "Answer", MARKERS)])] },
      { key: "offer", label: "What we offer", note: "Off the page since 11 Nov 2026. Each line links into a Solutions section", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Lines", "line", [t("name", "Name"), ta("line", "Line"), t("hash", "Section", "assess, sprints or workshops: the Solutions section it lands on")], "Assessments, sprints, workshops. Keep three")] },
      { key: "start", label: "The close", fields: [t("title", "Question"), ta("sub", "Line under it", "Leave empty for none"), t("placeholder", "Field placeholder"), t("startLabel", "Start button"), t("ctaPrimary", "Primary button"), t("ctaSecondary", "Secondary button")] },
    ],
  },
  {
    id: "about",
    name: "About",
    note: "The team, Sapien Labs, what we believe.",
    path: "/about",
    sections: [
      { key: "head", label: "Page head", fields: [t("kicker", "Eyebrow"), ta("title", "Title"), ta("lede", "Lede")] },
      { key: "believe", label: "What we believe", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("big", "Big line"), ta("p1", "Paragraph one"), ta("p2", "Paragraph two")] },
      { key: "partner", label: "Sapien Labs", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("p1", "Paragraph one"), ta("p2", "Paragraph two")] },
      { key: "team", label: "Team", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("members", "People", "person", [t("name", "Name"), t("role", "Role"), ta("bio", "One line", "Shown when there is no full bio"), ta("about", "Full bio", "Blank line between paragraphs. Leave empty to show the one line"), img("photo", "Headshot", "Square works best")])] },
    ],
  },
  {
    id: "process",
    name: "The Science",
    note: "The science, with Sapien Labs.",
    path: "/science",
    sections: [
      { key: "head", label: "Page head", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede")] },
      { key: "science", label: "The science", note: "Sapien Labs. Only figures SAMUH has supplied in writing", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("p1", "Paragraph one"), ta("p2", "Paragraph two"), list("stats", "Figures", "figure", [t("n", "Number"), t("label", "Label")], "Only figures SAMUH has supplied in writing"), t("ctaPrimary", "Primary button"), t("ctaSecondary", "Secondary button")] },
      { key: "mhq", label: "The MHQ", note: "The six dimensions", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede"), list("items", "Dimensions", "dimension", [t("name", "Name"), t("line", "Line")], "Keep six")] },
      { key: "env", label: "The research", note: "The two Sapien Labs graphs. The bars themselves are in the code", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("p1", "Paragraph one"), ta("p2", "Paragraph two"), t("chart1Title", "Graph one, title"), ta("chart1Note", "Graph one, note"), t("chart2Title", "Graph two, title"), ta("chart2Note", "Graph two, note"), t("source", "Source line")] },
      { key: "faq", label: "FAQ", note: "At the foot of the page. Each question lives on one page only", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Questions", "question", [t("q", "Question"), ta("a", "Answer", MARKERS)])] },
    ],
  },
  {
    id: "solutions",
    name: "Solutions",
    note: "Team sprints, the assessments, keynotes and workshops.",
    path: "/solutions",
    sections: [
      { key: "head", label: "Page head", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede")] },
      { key: "assess", label: "Assessments", note: "LeadQ, TeamQ, OrgQ, as three tabs", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede", "Leave empty for none"), t("rowWho", "Label: who"), t("rowGet", "Label: get"), list("items", "Assessments", "assessment", [t("tag", "Tag", "You, Your team, Your organization"), t("name", "Name"), t("price", "Price"), ta("what", "What it is"), ta("more", "More on what it is", "Leave empty for none"), ta("who", "Who it is for"), ta("get", "What you get"), t("button", "Button"), t("door", "Door", "leadq, teamq or orgq: where the button goes, and the tab's link")], "Three tabs, in this order. Keep three"), ta("note", "Note under the title")] },
      { key: "tiers", label: "Sprints, on the platform", fields: [t("kicker", "Eyebrow"), t("title", "Title"), t("platform", "Label over the two tiers"), t("button", "Button under each tier", "Goes to Contact, on that tier. Leave empty for none"), list("items", "Tiers", "tier", [t("tag", "Tag"), t("name", "Name"), ta("what", "What it is"), ta("who", "Who it is for"), ta("get", "What you get")], "Two tiers: Supported, then Self-guided"), t("rowWhat", "Row label: what"), t("rowWho", "Row label: who"), t("rowGet", "Row label: get"), list("rows", "Comparison rows", "row", [t("label", "Row"), t("a", "Supported"), t("b", "Self-guided")]), ta("note", "Note under the title")] },
      { key: "exec", label: "Executive Team Sprints", note: "The main offering, first on the page. A conversation: no price on the page", fields: [t("tag", "Tag"), t("processTag", "Tag beside the stages", "Takes the tag's place from Pre-work on, at desktop width"), t("name", "Name"), t("button", "Button", "Goes to Contact, on Executive Team Sprints. Leave empty for none"), ta("what", "What it is", "Off the page since 16 Nov 2026"), ta("who", "Who it is for"), ta("get", "What you get")] },
      { key: "stages", label: "How a sprint runs", note: "The four stages, under Executive Team Sprints", fields: [list("items", "The stages", "stage", [t("verb", "Verb"), t("when", "When", "Pre-work, Day 1, Weeks 2 to 12, Day 90. Shown above the verb"), ta("body", "Body")], "Four stages, in order: Discover, Align, Co-create, Ritualize. Keep four"), ta("keepers", "Line under the stages", "The ritual keepers")] },
      { key: "cases", label: "The three cases", note: "Hidden until Rahul clears them. Only figures SAMUH has supplied in writing", fields: [t("title", "Title"), ta("lede", "Lede"), list("items", "Cases", "case", [t("who", "Team"), t("span", "Length"), t("n1", "First figure"), t("l1", "Its label"), t("n2", "Second figure"), t("l2", "Its label"), ta("quote", "Quote or line"), t("by", "Who said it")])] },
      { key: "workshops", label: "Workshops and Keynotes", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lead", "Lead line", "Leave empty for none"), ta("body", "Body"), list("formats", "Formats", "format", [t("name", "Name"), t("line", "Line")]), t("button", "Button", "Goes to Contact. Leave empty for none")] },
      { key: "faq", label: "FAQ", note: "At the foot of the page. Each question lives on one page only", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Questions", "question", [t("q", "Question"), ta("a", "Answer", MARKERS)])] },
    ],
  },
  {
    id: "teamq",
    name: "Explore TeamQ",
    note: "The intro, the tour, the tool and the ask.",
    path: "/teamq",
    sections: [
      { key: "head", label: "Page head", fields: [t("eyebrow", "Eyebrow"), t("title", "Title"), t("ctaPrimary", "Primary button"), t("ctaSecondary", "Secondary button")] },
      { key: "what", label: "What is TeamQ", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("p1", "Paragraph one"), ta("p2", "Paragraph two"), ta("p3", "Paragraph three", "{teamSize} becomes the demonstration team's size")] },
      { key: "tour", label: "The tour", fields: [list("items", "Steps", "step", [t("kicker", "Eyebrow"), t("title", "Title"), ta("text", "Text")], "Four steps, one per part of the tool. Keep four")] },
      { key: "tool", label: "The tool", fields: [t("title", "Title")] },
      { key: "ask", label: "The ask", fields: [t("title", "Title"), t("thanksTitle", "Thank you title"), t("thanksText", "Thank you text")] },
    ],
  },
  {
    id: "contact",
    name: "Contact",
    note: "The call back form, then the free assessment CTA.",
    path: "/contact",
    sections: [
      { key: "head", label: "Page head", note: "Beside the form", fields: [t("kicker", "Eyebrow"), t("title", "Title")] },
      { key: "form", label: "The form", note: "Two sentences: My name is [ ] and I'm interested in [what]. You can reach me at [ ], or call me at [ ]. Then the message, optional, and the consent box", fields: [
        t("myName", "Sentence start", "Before the name blank"), t("name", "Name name", "Read out by screen readers"), t("nameHint", "Name blank, empty"),
        t("interestedIn", "Sentence middle", "Before the dropdown"), list("interests", "Interested in: options", "option", [t("key", "Key", "What a button's link names (/contact?interest=key). Leave as it is"), t("label", "Option", "As it reads in the sentence: a Supported sprint")]),
        t("choose", "Unpicked option", "The first line of the dropdown"),
        t("myEmail", "Second sentence start", "Before the email blank"), t("myPhone", "Second sentence middle", "Before the phone blank"),
        t("email", "Email name", "Read out by screen readers"), t("emailHint", "Email blank, empty"), t("phone", "Phone name", "Read out by screen readers"), t("phoneHint", "Phone blank, empty"), t("message", "Message label"), ta("consent", "Consent box", "Must be ticked to send"),
        t("button", "Button"), t("sending", "Button while sending"), t("doneTitle", "Thanks title"), ta("doneText", "Thanks line"),
      ] },
      { key: "assess", label: "The assessment CTA", note: "At the foot of the page. The box's own words are under Start here", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("line", "Line")] },
    ],
  },
  {
    id: "start",
    name: "The email box",
    note: "The way in: on the home under the tool, on Contact, and under the Solutions cards.",
    path: "/contact#assess",
    sections: [
      { key: "form", label: "The box", note: "{email} becomes the address given", fields: [t("label", "Field label"), t("placeholder", "Placeholder"), t("button", "Button"), t("thanksTitle", "Thank you title"), ta("thanksText", "Thank you text"), t("talk", "Prefer to talk line"), t("talkLink", "Its link text")] },
    ],
  },
  {
    id: "insights",
    name: "Insights",
    note: "The index page. Posts are in the Blog tab.",
    path: "/insights",
    sections: [
      { key: "head", label: "Page head", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede", "Leave empty for none")] },
      { key: "research", label: "Research", fields: [t("eyebrow", "Eyebrow"), t("title", "Title")] },
      { key: "feed", label: "The feed", fields: [t("eyebrow", "Eyebrow"), t("title", "Title")] },
      { key: "meta", label: "Search and sharing", fields: [ta("description", "Description", "What Google and link previews show")] },
    ],
  },
  {
    id: "global",
    name: "Site-wide",
    note: "Nav, footer, contact details, the report, testimonials.",
    path: "/",
    sections: [
      { key: "brand", label: "Navigation", fields: [ta("partnerLine", "Partner line", "Two lines; the break is kept"), t("navCta", "Nav button")] },
      { key: "footer", label: "Footer", fields: [t("line", "Line", MARKERS), ta("about", "About"), t("talkHeading", "Talk to us heading"), t("bookCall", "Call back link", "Goes to Contact"), t("reportLabel", "Report link"), t("youtubeLabel", "YouTube link"), url("youtubeUrl", "YouTube URL")] },
      { key: "contact", label: "Contact details", fields: [t("email", "Email"), t("phone", "Phone", "As dialled, for example +15551234567. Empty shows a TODO")] },
      { key: "report", label: "Sapien Labs report", fields: [t("tag", "Tag"), ta("line", "The claim"), t("kicker", "Kicker"), t("download", "Download link"), t("onSite", "Site link"), url("page", "Report page URL"), url("pdf", "PDF URL")] },
      { key: "testimonials", label: "Testimonials", note: "Shown on Home and Solutions, one at a time", fields: [list("items", "Quotes", "quote", [
        ta("quote", "Quote", "Two or three sentences in their own words. 120 to 220 characters reads best at this size; longer and the section grows", 220),
        t("who", "Name"),
        t("role", "Role, organization"),
        img("photo", "Photo or logo", "Square, 400 × 400 px or larger, jpg, png or webp, under 1 MB. Shown at 112 px beside the quote. Empty shows the placeholder mark"),
      ], "Only quotes cleared for publication. Three to five is right for the carousel")] },
    ],
  },
];

export function pageSchema(id: string): PageSchema | undefined {
  return SCHEMA.find((p) => p.id === id);
}

// Drift check: every schema key exists in DEFAULTS with the right shape.
for (const page of SCHEMA) {
  const d = DEFAULTS[page.id] as Record<string, Record<string, unknown>>;
  for (const sec of page.sections) {
    const s = d[sec.key];
    if (!s) throw new Error(`content schema: ${page.id}.${sec.key} is not in DEFAULTS`);
    for (const f of sec.fields) {
      const v = s[f.key];
      if (f.type === "list" ? !Array.isArray(v) : typeof v !== "string") {
        throw new Error(`content schema: ${page.id}.${sec.key}.${f.key} is missing or the wrong type in DEFAULTS`);
      }
    }
  }
}
