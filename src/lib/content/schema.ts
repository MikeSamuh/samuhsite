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
      { key: "states", label: "Teams we work with", note: "Circles: a team's state as a headline, the leader's own words under it. They become the next section's circle", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Circles", "circle", [t("name", "Headline in the circle"), ta("quote", "In the leader's words", "No quotation marks: the page adds them")], "Keep three: on a phone they take turns")] },
      { key: "focus", label: "The overlooked performance driver", note: "Two nested circles become three, a call-out, then three people filling up as the dial sweeps from one end to the other", fields: [t("eyebrow", "Eyebrow"), t("titleOthers", "Title, first state", MARKERS), t("titleWe", "Title, second state", MARKERS), ta("callout", "Call-out before the third state", "Tildes around the words to colour cyan. Leave empty for none"), t("stepsTitle", "Sprint beat: title", "After the call-out, before the people. Leave empty for no beat"), ta("stepsLede", "Sprint beat: line"), list("steps", "Sprint beat: steps", "step", [t("name", "Name"), t("line", "Line")], "Keep four"), t("stepsFoot", "Sprint beat: closing line"), list("proof", "Sprint beat: impact figures", "figure", [t("n", "Number"), t("label", "What moved"), t("who", "Where")], "Under the closing line. Only figures SAMUH has supplied in writing"), t("titleHow", "Title, third state", MARKERS), t("howLabel", "Dial label"), t("dialLow", "Dial, left end"), t("dialHigh", "Dial, right end"), t("daysUnit", "Unit after the days figure"), t("daysLine", "After the days figure"), t("moneyLine", "After the money figure"), ta("moneyNote", "Caption under the money figure"), t("doneLine", "Line at the thriving end", "Takes the money figure's place"), ta("source", "Source line", "The numbers are in code"), t("reportLine", "Citation: the linked title", "Leave empty for none"), url("reportUrl", "Citation: link"), t("reportAfter", "Citation: after the title"), list("levels", "The three circles", "level", [t("name", "Name"), t("label", "Label"), ta("note", "Note")], "In this order: enterprise, individual, team. Keep three")] },
      { key: "tool", label: "TeamQ", note: "The section head, and the call-out between the tool and the cards", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("pitch", "Pitch under the tool", "Leave empty for none"), t("callout", "Call-out line", "Above the button, between the tool and the cards"), t("cta", "Call-out button")] },
      { key: "voices", label: "Testimonials", note: "The quotes themselves are under Site-wide", fields: [t("kicker", "Eyebrow"), t("title", "Title")] },
      { key: "case", label: "Case study", fields: [t("kicker", "Eyebrow"), t("title", "Title"), t("tag", "Tag line"), t("line", "Headline"), list("stats", "Figures", "figure", [t("n", "Number"), t("label", "Label")], "Only figures SAMUH has supplied in writing"), t("cta", "Download link"), url("url", "Case study file", "The PDF: a file on the site (/samuh-leadership-team-performance-case-study.pdf) or a share link. Every download is counted in Analytics. Empty hides the download link")] },
      { key: "faq", label: "FAQ", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Questions", "question", [t("q", "Question"), ta("a", "Answer", MARKERS)])] },
      { key: "offer", label: "What we offer", note: "Off the page since 11 Nov 2026. Each line links into a Solutions section", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Lines", "line", [t("name", "Name"), ta("line", "Line"), t("hash", "Section", "assess, sprints or workshops: the Solutions section it lands on")], "Assessments, sprints, workshops. Keep three")] },
      { key: "start", label: "The close", fields: [t("title", "Question"), ta("sub", "Line under it", "Leave empty for none"), t("placeholder", "Field placeholder"), t("startLabel", "Start button"), t("ctaPrimary", "Primary button"), t("ctaSecondary", "Secondary button")] },
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The home title is shown exactly as written", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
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
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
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
      { key: "sprint", label: "The sprint", note: "The four stages, as on Solutions (the stages themselves are edited there)", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Line over the stages")] },
      { key: "faq", label: "FAQ", note: "At the foot of the page. Each question lives on one page only", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Questions", "question", [t("q", "Question"), ta("a", "Answer", MARKERS)])] },
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
    ],
  },
  {
    id: "solutions",
    name: "Solutions",
    note: "Team sprints, the assessments, keynotes and workshops.",
    path: "/solutions",
    sections: [
      { key: "head", label: "Page head", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede"), t("ctaLine", "Line over the LeadQ button", "Leave empty for none"), t("cta", "LeadQ button")] },
      { key: "assess", label: "Assessments", note: "LeadQ, TeamQ, OrgQ, as three tabs", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede", "Leave empty for none"), t("rowWho", "Label: who"), t("rowGet", "Label: get"), list("items", "Assessments", "assessment", [t("tag", "Tag", "You, Your team, Your organization"), t("name", "Name"), t("price", "Price"), ta("what", "What it is"), ta("more", "More on what it is", "Leave empty for none"), ta("who", "Who it is for"), ta("get", "What you get"), t("button", "Button"), t("door", "Door", "leadq, teamq or orgq: where the button goes, and the tab's link")], "Three tabs, in this order. Keep three"), ta("note", "Note under the title")] },
      { key: "tiers", label: "Delivery options", note: "Three ways to run a sprint, shown in turn as the page scrolls", fields: [t("kicker", "Eyebrow"), t("title", "Title", "Leave empty for none"), t("platform", "Label over the options", "Leave empty for none"), t("button", "Button under each option", "Goes to Contact, on that option. Leave empty for none"), list("items", "Options", "option", [t("tag", "How we'll work with you"), t("name", "Name"), ta("what", "What it is", "Leave empty for none"), ta("who", "Recommended for"), ta("get", "How we deliver it")], "Three: Guided, Supported, Self-guided"), t("rowWhat", "Row label: what"), t("rowHow", "Row label: how we work with you"), t("rowWho", "Row label: who"), t("rowGet", "Row label: get"), list("rows", "Comparison rows", "row", [t("label", "Row"), t("a", "Supported"), t("b", "Self-guided")]), ta("note", "Note under the title")] },
      { key: "exec", label: "90 Day Team Sprints", note: "The main offering, first on the page. A conversation: no price on the page", fields: [t("tag", "Tag"), t("processTag", "Tag beside the stages", "Takes the tag's place from Pre-work on, at desktop width"), t("name", "Name"), t("button", "Button", "Goes to Contact, on the sprints. Leave empty for none"), ta("what", "What it is", "Off the page since 16 Nov 2026"), ta("who", "Who it is for"), ta("get", "What you get"), t("includesLabel", "Label: what it includes"), ta("includes", "What it includes")] },
      { key: "stages", label: "How a sprint runs", note: "The four stages, under Executive Team Sprints", fields: [list("items", "The stages", "stage", [t("verb", "Verb"), t("when", "When", "Pre-work, Day 1, Weeks 2 to 12, Day 90. Shown above the verb"), ta("body", "Body")], "Four stages, in order: Discover, Align, Co-create, Ritualize. Keep four"), ta("keepers", "Line under the stages", "The ritual keepers")] },
      { key: "cases", label: "The three cases", note: "Hidden until Rahul clears them. Only figures SAMUH has supplied in writing", fields: [t("title", "Title"), ta("lede", "Lede"), list("items", "Cases", "case", [t("who", "Team"), t("span", "Length"), t("n1", "First figure"), t("l1", "Its label"), t("n2", "Second figure"), t("l2", "Its label"), ta("quote", "Quote or line"), t("by", "Who said it")])] },
      { key: "workshops", label: "Workshops and Keynotes", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lead", "Lead line", "Leave empty for none"), ta("body", "Body"), list("formats", "Formats", "format", [t("name", "Name"), t("line", "Line")]), t("button", "Button", "Goes to Contact. Leave empty for none")] },
      { key: "faq", label: "FAQ", note: "At the foot of the page. Each question lives on one page only", fields: [t("kicker", "Eyebrow"), t("title", "Title"), list("items", "Questions", "question", [t("q", "Question"), ta("a", "Answer", MARKERS)])] },
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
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
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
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
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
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
      { key: "cases", label: "Case studies", note: "Each a PDF; every download is counted in Analytics", fields: [t("eyebrow", "Eyebrow"), t("title", "Title"), t("cta", "Download link"), list("items", "Case studies", "case study", [t("slug", "Short name", "Letters and dashes only. The download counts under it"), t("tag", "Tag"), t("title", "Title"), ta("line", "Line"), img("cover", "Cover"), url("url", "The PDF")])] },
      { key: "feed", label: "The feed", fields: [t("eyebrow", "Eyebrow"), t("title", "Title"), t("all", "Filter: everything"), t("video", "Filter: video"), t("articles", "Filter: articles"), t("topic", "Topic label"), t("empty", "Nothing matches")] },
      { key: "post", label: "On a post", note: "The words around every post and on its card", fields: [t("video", "Video"), t("article", "Article"), t("research", "Research"), t("episode", "Episode"), t("read", "After a reading time", "3 min read"), t("watch", "After a video's length", "3:15 watch"), t("by", "By"), t("date", "Date"), t("time", "Time"), t("topics", "Topics"), t("transcript", "Transcript"), t("transcriptNote", "Under Transcript"), t("youtube", "YouTube link"), t("previous", "Previous"), t("next", "Next"), t("relatedKicker", "Related eyebrow"), t("relatedTitle", "Related title"), t("all", "Link back to the feed")] },
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
    ],
  },
  {
    id: "careers",
    name: "Careers",
    note: "The page around the roles. The roles themselves are in the Careers tab.",
    path: "/careers",
    sections: [
      { key: "head", label: "Page head", fields: [t("kicker", "Eyebrow"), t("title", "Title"), t("ledeOpen", "Lede with roles open"), t("ledeNone", "Lede with none open")] },
      { key: "roles", label: "Open roles", fields: [t("kicker", "Eyebrow"), t("one", "Title, one role"), t("many", "Title, several", "{n} is the number"), t("remote", "Remote"), t("posted", "Posted")] },
      { key: "note", label: "Note, with no role open", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("text", "Line"), t("nameLabel", "Name label"), t("emailLabel", "Email label"), t("messageLabel", "Message label"), t("button", "Button"), t("thanks", "Thank you")] },
      { key: "job", label: "On a role's page", fields: [t("where", "Where"), t("type", "Type"), t("posted", "Posted"), t("closes", "Closes"), t("tbd", "No place given"), t("howToApply", "How to apply heading"), t("writeTo", "Before the email address"), t("apply", "Apply link"), t("all", "Link back to the roles")] },
      { key: "meta", label: "Search and sharing", note: "What Google, AI answers and link previews show. The title gets \u201c· SAMUH\u201d after it", fields: [t("title", "Title", "Under 60 characters reads in full"), ta("description", "Description", "One or two sentences, under 160 characters reads in full", 160)] },
    ],
  },
  {
    id: "legal",
    name: "Legal",
    note: "Privacy, terms and cookies. Drafts until SAMUH's counsel has read them.",
    path: "/privacy",
    sections: [
      { key: "privacy", label: "Privacy policy", fields: [t("title", "Title"), t("updated", "Last updated"), ta("description", "Search description", undefined, 160), ta("body", "The policy", "Markdown: ## for a heading, - for a list, **bold**. A line starting TODO(content) shows as a note")] },
      { key: "terms", label: "Terms of use", fields: [t("title", "Title"), t("updated", "Last updated"), ta("description", "Search description", undefined, 160), ta("body", "The policy", "Markdown: ## for a heading, - for a list, **bold**. A line starting TODO(content) shows as a note")] },
      { key: "cookies", label: "Cookie policy", fields: [t("title", "Title"), t("updated", "Last updated"), ta("description", "Search description", undefined, 160), ta("body", "The policy", "Markdown: ## for a heading, - for a list, **bold**. A line starting TODO(content) shows as a note"), t("settings", "Settings button")] },
      { key: "labels", label: "Around every policy", fields: [t("kicker", "Eyebrow"), t("updated", "Before the date")] },
    ],
  },
  {
    id: "global",
    name: "Site-wide",
    note: "Nav, footer, contact details, the report, testimonials.",
    path: "/",
    sections: [
      { key: "brand", label: "Navigation", fields: [ta("partnerLine", "Partner line", "Two lines; the break is kept"), t("navCta", "Nav button")] },
      { key: "footer", label: "Footer", fields: [t("line", "Line", MARKERS), ta("about", "About"), t("talkHeading", "Talk to us heading"), t("bookCall", "Call back link", "Goes to Contact"), t("reportLabel", "Report link"), t("youtubeLabel", "YouTube link"), url("youtubeUrl", "YouTube URL"), t("partnerCap", "Above the Sapien Labs logo"), t("companyHeading", "First column heading"), t("resourcesHeading", "Second column heading"), t("careersLabel", "Careers link"), t("teamqLabel", "TeamQ link"), t("rights", "After the copyright year"), t("privacy", "Privacy link"), t("terms", "Terms link"), t("cookies", "Cookies link"), t("backToTop", "Back to top link")] },
      { key: "forms", label: "Form messages", note: "Shared by every form: Contact, the email box, the TeamQ ask and the Careers note. The ask's field labels are here too", fields: [t("nameRequired", "No name"), t("emailRequired", "No email"), t("workEmailRequired", "No work email (the email box)"), t("emailShape", "Email looks wrong"), t("interestRequired", "No interest chosen (Contact)"), t("phoneShape", "Phone looks wrong"), t("consentRequired", "Consent box not ticked"), t("messageRequired", "No message (Careers)"), t("companyRequired", "No company"), t("teamSizeRequired", "No team size"), t("optional", "Beside an optional field"), t("sending", "Button while sending"), t("failed", "Not sent", "The page adds the email address and a full stop"), t("failedMessage", "Contact form not sent"), t("failedDetails", "TeamQ ask not sent"), t("orEmail", "Before the email address"), t("change", "Change link (TeamQ ask)"), t("cont", "Continue button"), t("send", "Send button"), t("step", "Step counter", "{n} is the step"), t("workEmail", "Work email label"), t("name", "Name label"), t("role", "Role label"), t("rolePlaceholder", "Role placeholder"), t("phone", "Phone label"), t("company", "Company label"), t("teamSize", "Team size label"), t("teamSizeChoose", "Team size, nothing picked"), t("teamSizeMax", "Team size, the largest"), t("hoping", "What they hope to change"), t("bookInstead", "After the thank you")] },
      { key: "consent", label: "Cookie banner", note: "The bar at the foot of the first visit, and the settings it opens", fields: [ta("text", "The bar's line"), t("policy", "Link to the cookie policy"), t("settings", "Settings link"), t("decline", "Decline button"), t("accept", "Accept button"), t("title", "Settings: title"), ta("intro", "Settings: line"), t("necessary", "Necessary"), ta("necessaryNote", "Necessary: note"), t("alwaysOn", "Always on"), t("analytics", "Analytics"), ta("analyticsNote", "Analytics: note"), t("marketing", "Marketing"), ta("marketingNote", "Marketing: note"), t("declineAll", "Settings: decline"), t("save", "Settings: save")] },
      { key: "notFound", label: "Page not found", note: "The 404 page", fields: [t("kicker", "Eyebrow"), t("title", "Title"), ta("lede", "Lede"), t("home", "Home button"), t("insights", "Insights button"), t("contact", "Contact button")] },
      { key: "deck", label: "Metaphor cards", note: "The words around the card deck. The cards themselves are in the Cards tab", fields: [t("kicker", "Page eyebrow", "The metaphor cards page"), t("title", "Page title"), t("shuffle", "Shuffle button"), t("pick", "Pick button"), t("question", "Question on the card"), ta("thanks", "After sharing", "Asterisks around the words that link to Contact"), t("failed", "Not sent"), t("share", "Share button"), t("view", "View responses button"), t("back", "Back to the card button"), t("next", "Another card button"), t("loading", "While loading responses"), t("empty", "No responses yet")] },
      { key: "people", label: "Team bios", note: "About, under a long bio", fields: [t("more", "Open"), t("less", "Close")] },
      { key: "figures", label: "Chart numbers", note: "The Science, over each chart. The charts themselves are research data, in the code", fields: [t("one", "First chart"), t("two", "Second chart")] },
      { key: "nav", label: "Menu", note: "The page names in the menu and the footer, and the Solutions list", fields: [t("home", "Home"), t("solutions", "Solutions"), t("process", "The Science"), t("insights", "Insights"), t("about", "About"), t("contact", "Contact"), t("sprints", "Solutions list: sprints"), t("assess", "Solutions list: assessments"), t("workshops", "Solutions list: workshops"), t("explore", "Explore button"), t("menu", "Phone menu heading"), t("research", "Insights list: research"), t("articles", "Insights list: articles"), t("videos", "Insights list: videos"), t("caseStudies", "Insights list: case studies")] },
      { key: "contact", label: "Contact details", fields: [t("email", "Email"), t("phone", "Phone", "As dialled, for example +15551234567. Empty shows a TODO"), t("vanity", "Phone as letters", "Under the number in the footer. Leave empty for none")] },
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
