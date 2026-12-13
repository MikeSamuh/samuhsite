# CLAUDE.md

Read this first, every session. It is the operating brief for this repo.

## What this is

The website for SAMUH (samuh.work), an organisational and high-performance
consulting firm working in partnership with Sapien Labs. Built and maintained
by Wilfred Hirst (Vynfred LLC) on a monthly retainer.

Two jobs, in this order:

1. **Educate.** Teach the SAMUH model to people who have never heard it, using
   SAMUH's own research as the proof.
2. **Generate leads.** Move the ones who are ready into a conversation with the
   sales team.

Everything on the site serves one of those two.

## Art direction

The client does not want to look corporate. Their words, agreed in
conversation: an onboarding process for new clients, but on mushrooms.

Playful, organic, slightly psychedelic. Never childish. They sell to Fortune
500 companies, so it has to survive a boardroom.

The working split:

- **Looseness** in the background, the motion, the illustration, and the
  contrast between hairline and heavy stroke
- **Discipline** in the typography, the spacing, and using one loud color at a
  time

If a change makes the page more playful by making it less legible or less
credible, it is the wrong change.

## Stack

- Design values come from tokens, Tailwind only for layout and spacing
- GSAP with ScrollTrigger for scroll sequences, Framer Motion for component
  transitions. Neither is installed yet; wait for the direction decision
- The admin at `/hq-7h3k` is the CMS: page copy, Insights posts, the style
  guide and analytics. Content lives in Upstash Redis on Vercel, images in
  Vercel Blob. See `docs/admin.md`
- Clarify (clarify.ai) is the CRM. All lead capture posts there through one
  server route. API key is server-side only, never `NEXT_PUBLIC_`
- Vercel. `main` is production, every branch gets a preview URL

## Commands

`npm run build` must pass before any push to main.

**Run the full checks before every change goes out** (Mike, 13 Dec 2026),
to prove nothing else is affected: `npm run check`, which is the
typecheck, the lint, every unit test (`npm test`) and the build. Then
request every page in `/sitemap.xml`; each must answer 200. Say what ran
and what did not.

**A change comes with its tests.** New code gets tests in `tests/`, which
mirrors `src/`; changed behaviour changes its tests in the same commit.
A test never reaches the network or the real document store, and never
asserts an invented figure. See `tests/README.md`.

## Hard rules

Not style preferences. Each one exists because breaking it causes a real
problem with the client.

**1. Never invent facts.** No statistics, sample sizes, percentages, client
names, years of research or case study outcomes unless SAMUH supplied them in
writing. If a number is needed and we do not have it, write `TODO(content)`
and leave it visible. A plausible fake number that ships and gets quoted back
is the worst failure mode in this project.

**2. The logo is untouchable.** The lettering is custom and handmade. SAMUH's
brand book forbids recreating, redrawing or modifying it. Place the supplied
SVG. Never set "SAMUH" in a web font as a substitute.

**3. No design values outside `src/lib/tokens.ts`.** No hex codes, font stacks,
radii, line weights or durations typed into a component or a stylesheet.
Everything reads a CSS custom property.

**4. The intake assessment is not TeamQ.** SAMUH has a validated instrument
called TeamQ. Ours is a separate intake tool with its own logic. It must not
share the TeamQ algorithm, must never be labelled validated or scientific, and
must never be presented as diagnostic.

`/teamq` carries a **TeamQ teaser**: it explains what TeamQ does and lets
the visitor play with toggles. That is fine. What is not fine is any copy
implying the toggles are TeamQ, or that the number they produce is a TeamQ
result. "See how TeamQ thinks" is allowed. "Your TeamQ score" is not.

**5. No accounts, payments or dashboard.** Not in this build. Lead records, not
user records. If a request implies authentication, Stripe, gated content or
stored assessment history, it needs a conversation, not an implementation.

The one exception is the team's own admin at `/hq-7h3k` (21 October 2026):
magic-link sign in for the addresses on `ADMIN_EMAILS`, so SAMUH can edit
copy and publish Insights. That is staff access, not visitor accounts, and
nothing about a visitor is stored. The one thing a visitor can leave is a
line beside a metaphor card, kept anonymous: the card, the words and the
time, nothing else (23 October 2026). See `docs/admin.md`.

Careers postings are part of the same exception (6 November 2026): staff
post roles from the admin. Applying is an email address or a link on the
posting. No uploads, no stored applications.

The admin's sign-in was switched off in code from 23 October 2026
(`ADMIN_OPEN`) and switched back on for launch on 3 December 2026.

Note the one subtlety: assessment results do get a shareable URL. Encode the
result in the URL or store the minimum needed for that one link. That is not
the same as building accounts, and it is not licence to start storing user
data generally.

**6. Language.** "A multi-team organization", never "an enterprise". Teams stay
the subject. Sapien Labs is credited as a partner, not cited as a footnote.

**7. No em dashes.** Commas, colons or full stops. Site copy, docs, and
anything client-facing.

## Quality bar

From the signed scope. These are contractual, not aspirational.

- LCP under 2.5s. Lighthouse performance 90 or better on throttled mobile
- WCAG 2.1 AA. Keyboard navigation, visible focus, semantic structure, and
  contrast that holds across the dark palette
- Chrome, Safari, Firefox, Edge. Desktop and mobile
- Reduced motion support throughout, not retrofitted

## Working style

- **The site is at the root.** The working draft was promoted on
  21 October 2026 and the drafts, `/design` and `/layout` are gone (B lives
  in git history before that date). Pages are in `src/app/(site)/`, the
  sections and pages they compose in `src/app/layout/*`, and the one
  composition (frame, nav, section order, copy flags) in `src/lib/site.ts`
- **Every internal link is a real `<Link href>`** reading `ROUTES` in
  `src/lib/site.ts`. No `href="#"` with a click handler: a crawler follows
  links, not handlers
- **Every page's metadata goes through `pageMeta()`** in `src/lib/seo.ts`,
  so the canonical URL and the sharing cards never drift. Structured data
  goes through `<JsonLd>`
- **Every email address shown on the site goes through `<Email>`**
  (`src/components/site/Email.tsx`, Mike, 13 Dec 2026). Never a
  `mailto:` or a plain address in JSX, in structured data, or typed into a
  string in `src/`: a harvester reads the HTML, the page data and the
  scripts. `src/lib/email-guard.ts` says how it works
- Prefer editing an existing file to creating a new one
- Branch, review on the Vercel preview URL, then merge
- **Local only until told to push.** Commit on a branch as much as you like,
  but never `git push`, open a PR, or merge until Wilfred says so. The repo
  is the client's and every push is visible to them
- **In Mike's own sessions, show the change without being asked** (Mike,
  13 Dec 2026). For a small visual change, a screenshot from the local
  site and a short explanation are enough. When he needs to click through
  it, push the branch and give the Vercel preview URL. For a change with
  nothing to see, say what changed and how to confirm it. Never merge to
  `main` until he says so: `main` is production
- If a change touches scope, pricing or the launch date, flag it rather than
  building it
- When the client contradicts a doc in `docs/`, update the doc in the same
  commit. Docs that drift are worse than no docs

## Context files

| File | Read it when |
|---|---|
| `docs/brief.md` | You need positioning, audience, tone or the Sapien Labs relationship |
| `docs/scope.md` | You are adding or arguing about a page, section or feature |
| `docs/design-system.md` | You are touching tokens, type, color, line weight or motion |
| `docs/content.md` | You need to know who owns a piece of copy, or what we may claim |
| `docs/assets.md` | You need a logo, font, photo or video |
| `docs/conventions.md` | You are writing new components |
| `docs/milestones.md` | You need to know what is in flight and what is next |
| `docs/milestones-runbook.md` | Wilfred is driving M2 to M5 step by step |
| `docs/crm-integration.md` | You are touching any form, the assessment result, or lead capture |
| `docs/sprint-intakes.md` | You are building /contact, /talk, the TeamQ teaser, or /api/lead |
| `docs/sprint-intakes-runbook.md` | Wilfred is driving the sprint step by step. Follow the step he pasted, not the whole spec at once |
| `docs/sprint-solutions.md` | You are building Methodology, Solutions, the nav dropdowns, the way in, or Careers (the 6 Nov 2026 call) |
| `docs/sprint-solutions-runbook.md` | Wilfred is driving that sprint step by step. Follow the step he pasted |
| `docs/insights-inventory.md` | You are working on Insights or the content migration |
| `docs/insights-pipeline.md` | You are turning a transcript into an Insights post |
| `docs/admin.md` | You are touching `/hq-7h3k`, the content layer, or how posts are stored |
| `docs/decisions.md` | You are about to relitigate something |
