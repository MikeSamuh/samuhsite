# Admin panel

`/hq-7h3k`, with its API under `/api/hq-7h3k`. Not `/admin`, so it is not
the first thing a stranger types; the pages carry noindex and robots.txt
does not name the path. Both halves of the path are one constant in
`src/lib/admin/paths.ts` plus the two folder names and the literal
matcher in `src/middleware.ts`. The team's back end for the site: the words on every page, the
Insights posts, the style guide, and the numbers. Built 21 October 2026 on
`feat/admin`. No visitor accounts: this is the team signing in, which is a
different thing from CLAUDE.md rule 5 and is called out there.

## Signing in

Magic link. Enter a work email on `/hq-7h3k/login`; if it is on
`ADMIN_EMAILS`, a single-use link arrives by email (Resend, the same key
the lead notify uses) and signs the browser in for thirty days. The form
answers the same way whether or not the address is on the list.

Adding someone: add their address to `ADMIN_EMAILS` in Vercel and redeploy.
Removing someone: take it out; their next request fails even with a live
cookie, because `currentUser()` re-checks the list.

Local dev with no `RESEND_API_KEY`: the link prints in the terminal and
shows on the login page.

**Closed for launch (3 December 2026).** `ADMIN_OPEN` in
`src/lib/admin/session.ts` was `true` from 23 October 2026 while the
sign-in email only reached Mike; it is `false` now, Wilfred's call, so
every admin page and API call needs the magic link.

The list: when `ADMIN_EMAILS` is not set on Vercel, `DEFAULT_ADMINS` in
`src/lib/admin/auth.ts` applies (rahul, jake, calina and mike at samuh.org,
and Wilfred). Setting `ADMIN_EMAILS` replaces it.

The session secret: `ADMIN_SESSION_SECRET` when set; until then production
signs with a value derived from `RESEND_API_KEY`, which is already on
Vercel. Rotating the Resend key signs everyone out.

Sign-in tokens live in the store, so production sign-in needs Upstash
Redis attached, the same as every save.

| Piece | File |
|---|---|
| Session cookie, signed JWT, edge-safe | `src/lib/admin/session.ts` |
| Whitelist, tokens, the email | `src/lib/admin/auth.ts` |
| The gate on the admin pages and API | `src/middleware.ts` |

## Where things are stored

`src/lib/admin/store.ts`, one interface, two backends:

- **Upstash Redis** when `UPSTASH_REDIS_REST_URL` and `_TOKEN` are set (the
  Marketplace integration; it may write `KV_REST_API_URL` and `_TOKEN`, which
  also work). This is production
- **Redis over its own protocol** when `REDIS_URL` is set: the Redis Cloud
  integration on samuhsite writes it (3 December 2026). This is production
- **Files under `.data/store/`** otherwise. Local dev only, never committed

Images go to Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set, else to
`public/uploads/` locally.

Keys: `content:<page>`, `post:<slug>`, `reflection:<id>`, `auth:magic:<hash>`.

## The five tabs

**Content.** One document per page (`home`, `about`, `process`,
`solutions`, `teamq`, `contact`, `insights`, `global`). The fields and
their labels are `src/lib/content/schema.ts`; the defaults, which are the
copy as it stood when the admin was built, are `src/lib/content/defaults.ts`.
A save stores only that page and revalidates the whole tree, so the site
stays static between edits. Reset deletes the document and the defaults
show again.

Testimonials are under Site-wide. Each quote has a name, a role, and a
photo or logo: square, 400 × 400 px or larger, jpg, png or webp, under
1 MB (the upload route refuses anything over 8 MB or not an image). It
shows at 112 px beside the quote; empty shows the placeholder mark. The
quote reads best at 120 to 220 characters, and the editor counts against
220 without blocking a longer one.

Since 3 December 2026 every page has a **Search and sharing** section
(the title and description Google, AI answers and link previews show),
there is a **Careers** page for the words around the roles, and Site-wide
carries the menu names, the footer labels, the 404 page, the form
messages, the metaphor deck's words, the bio buttons and the chart
numbers. Client components read Site-wide through `useGlobalWords()` in
`src/components/site/GlobalWords.tsx`, which SiteShell provides. The **Legal** page (3 December 2026) holds the Privacy, Terms and Cookie
policies as markdown, served at /privacy, /terms and /cookies; drafts
until SAMUH's counsel has read them; the legal entity, address and
governing law are still to add. What
stays in code on purpose: the TeamQ tool's factor names and readout, and
the Science charts' rows and axes, because they are the research model
and its data (CLAUDE.md rule 1).

Adding a field: add it to `defaults.ts` and to `schema.ts` (a check at load
throws if they drift), then read it in the component. The site reads the
merged content through `getContent()` in a server page and passes it down;
components without it show the defaults, which is what the frozen drafts
and the layout tool want.

**Blog.** Posts written in the admin are documents with HTML bodies from
the editor (Tiptap). The Insights loader merges them with the MDX files in
`content/insights/`; a stored post with a file's slug replaces the file.
Opening a file post in the admin converts its markdown to HTML; saving it
makes the admin copy, and the file is only a fallback from then on.
Deleting the admin copy brings the file back.

YouTube: paste a watch link on its own line, or press the YouTube button.
The site swaps the embed for its own click-to-play player.

Only `published` posts with a date show. `draft` and `review` never render.

**Careers.** A posting is a document under `job:<slug>`
(`src/lib/admin/jobs.ts`): title, location or Remote, type, summary, a body
from the same editor as posts, how to apply (an email address or a link),
status and dates. Only `open` postings are on the site, at `/careers` and
`/careers/<slug>`, with `JobPosting` structured data and a sitemap entry;
`draft` and `closed` 404. With none open, `/careers` invites a note, which
posts to `/api/lead` as flow `careers`: the notify email only, never
Clarify. Staff access, the same exception as the rest of the admin: no
uploads, no stored applications (6 November 2026).

**Cards.** The metaphor deck on the home page: each card is a drawing
and a name. Add a card (upload the drawing, it goes to Blob, or paste a
path), rename, move, delete, then Save; the list is one document under
`cards:list` and the home page re-renders. Without a saved list the two
cards in `src/lib/site.ts` show, and Reset goes back to them. Wilfred's
ask on 23 October 2026. Below the deck on the same tab: what visitors
shared beside a card, each one a document under `reflection:<id>` with
the card's name, the words and the time, nothing else, so CLAUDE.md rule
5 holds. A visitor's line arrives hidden; "Show on card" puts it on the
back of that card for everyone, "Delete" removes it. The card reads and
writes through `/api/reflection`,
public and anonymous; the admin's own routes are `/api/hq-7h3k/cards`
and `/api/hq-7h3k/reflections`. The words beside the deck are in the
code (`DECK` in `src/app/layout/sections.tsx`), not in the Content tab.

**Brand.** Read-only, rendered from `src/lib/tokens.ts` and the locked hash
in `src/lib/layout.ts`, so it cannot drift from the site. The rules are the
ones in CLAUDE.md, `docs/brief.md` and `docs/assets.md`.

**Analytics.** GA4 through the Data API with a service account
(`src/lib/admin/ga4.ts`), cached ten minutes. The GA4 tag itself (`G-GTW2GRE9WY`,
`src/lib/tags.ts`) is loaded by the root layout on the production
deployment, directly, with no Tag Manager. Vercel Analytics is
on the page too and is enabled on the project. The tab reads it through
Vercel's REST API (`src/lib/admin/vercel-analytics.ts`) once
`VERCEL_ACCESS_TOKEN` is set; without the token it links out. The Meta Pixel (`src/lib/tags.ts`)
runs on the production deployment only; its numbers are read in Meta's
Events Manager, not here. GA4 and the pixel both wait for the visitor's
yes to cookies (`src/components/site/Consent.tsx`), so their numbers count
the visitors who accepted, not all of them. Vercel Analytics sets no cookie
and counts everyone.

## Setting it up on Vercel

1. `ADMIN_EMAILS`, `ADMIN_SESSION_SECRET` (any long random string),
   `ADMIN_ORIGIN` (`https://samuh.work` once live)
2. Upstash Redis from the Marketplace, attached to the project
3. Blob store (Mike, already on the M2 list) for uploads
4. `GA4_PROPERTY_ID` and
   `GA4_SERVICE_ACCOUNT_KEY` for the tab, steps on the tab itself
5. `RESEND_API_KEY` is already there for leads; `RESEND_FROM` once the
   domain is verified, so sign-in links come from samuh.work

## Not in this build

- Previewing unsaved content. Save, then open the page
- Reordering sections or turning them off from the admin. That is still
  `drafts.ts`
- Roles. Everyone on the list can do everything
