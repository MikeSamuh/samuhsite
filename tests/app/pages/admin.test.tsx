import "./_mocks";
import { render, screen, within } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { nav } from "../../setup/dom";
import AdminRoot, { metadata as adminMetadata } from "@/app/hq-7h3k/layout";
import PanelLayout from "@/app/hq-7h3k/(panel)/layout";
import AdminIndex from "@/app/hq-7h3k/(panel)/page";
import LoginPage from "@/app/hq-7h3k/(auth)/login/page";
import BlogIndex from "@/app/hq-7h3k/(panel)/blog/page";
import NewPost from "@/app/hq-7h3k/(panel)/blog/new/page";
import EditPost from "@/app/hq-7h3k/(panel)/blog/[slug]/page";
import BrandPage from "@/app/hq-7h3k/(panel)/brand/page";
import CardsMoved from "@/app/hq-7h3k/(panel)/cards/page";
import CareersIndex from "@/app/hq-7h3k/(panel)/careers/page";
import NewJob from "@/app/hq-7h3k/(panel)/careers/new/page";
import EditJob from "@/app/hq-7h3k/(panel)/careers/[slug]/page";
import ContentIndex from "@/app/hq-7h3k/(panel)/content/page";
import ContentPage from "@/app/hq-7h3k/(panel)/content/[page]/page";
import LandingIndex from "@/app/hq-7h3k/(panel)/landing/page";
import CardsPage from "@/app/hq-7h3k/(panel)/landing/metaphor-cards/page";
import { allowedEmails } from "@/lib/admin/auth";
import { defaultCards } from "@/lib/admin/cards";
import { saveJob } from "@/lib/admin/jobs";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { savePost } from "@/lib/admin/posts";
import { addReflection } from "@/lib/admin/reflections";
import { ADMIN_OPEN, SESSION_COOKIE, signSession } from "@/lib/admin/session";
import { savePageContent } from "@/lib/content/content";
import { SCHEMA } from "@/lib/content/schema";
import { filePosts } from "@/lib/insights";
import { LANDING } from "@/lib/landing";
import { adminVars } from "@/lib/tokens";
import { hrefsIn, isInternal, isPublicFile, isStaticRoute, parts, props, textOf } from "./_kit";

/** The team's admin at ADMIN_BASE. The panel's layout is where a page is
 *  refused: it reads the session cookie and sends anyone without a valid
 *  one to the login. The pages under it are rendered here as that layout
 *  would show them to someone signed in. */

const jar = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));

const ME = "editor@samuh.test";
const SECRET = "a-test-secret-of-at-least-sixteen-chars";
const LOGIN = `NEXT_REDIRECT ${ADMIN_BASE}/login`;

/** In jsdom the global Uint8Array is the window's, and Node's TextEncoder
 *  hands back Node's, which jose then refuses as a key ("must be one of
 *  type ... Uint8Array. Received an instance of Uint8Array"). The same
 *  bytes in the window's array, so the real session code runs unchanged. */
function sameRealmBytes() {
  const NodeEncoder = TextEncoder;
  vi.stubGlobal("TextEncoder", class {
    encode(text?: string) {
      return new Uint8Array(new NodeEncoder().encode(text));
    }
  });
}

/** A signed-in member of the team: on the list, with a cookie signed by the secret. */
async function signIn(email = ME) {
  sameRealmBytes();
  process.env.ADMIN_SESSION_SECRET = SECRET;
  process.env.ADMIN_EMAILS = ME;
  jar.clear();
  jar.set(SESSION_COOKIE, await signSession(email));
}

/** A page as the signed-in panel shows it. */
async function inPanel(page: ReactNode): Promise<ReactElement> {
  await signIn();
  return PanelLayout({ children: page });
}

const ARTICLE = { title: "A post from the admin", type: "article", status: "published", date: "2026-12-01", author: "Rahul Varma", summary: "Saved in a test.", tags: ["rituals"], html: "<p>Body.</p>" };
const ROLE = { title: "Team Coach", type: "Contract", summary: "Coach teams.", html: "<p>Work.</p>", apply: "https://example.com/apply", status: "open", location: "New York", remote: true, posted: "2026-12-01" };

describe("the admin's root layout", () => {
  it("is titled, and kept out of the index", () => {
    expect(adminMetadata.title).toBeTruthy();
    expect(adminMetadata.robots).toEqual({ index: false, follow: false });
  });

  it("wraps its pages in the admin's own surface, styled from the tokens", () => {
    const { container } = render(AdminRoot({ children: <p>inside</p> }));
    const root = container.querySelector<HTMLElement>(".adm")!;
    expect(root).toHaveTextContent("inside");
    for (const name of Object.keys(adminVars())) expect(root.style.getPropertyValue(name), name).not.toBe("");
  });
});

describe("the panel layout, the gate on every admin page", () => {
  it("is closed in code: no session, no admin", () => {
    expect(ADMIN_OPEN).toBe(false);
  });

  it("sends a visitor with no cookie to the login", async () => {
    process.env.ADMIN_SESSION_SECRET = SECRET;
    process.env.ADMIN_EMAILS = ME;
    jar.clear();
    await expect(PanelLayout({ children: <p>secret</p> })).rejects.toThrow(LOGIN);
  });

  it("sends a cookie that is not a session to the login", async () => {
    await signIn();
    jar.set(SESSION_COOKIE, "not-a-token");
    await expect(PanelLayout({ children: null })).rejects.toThrow(LOGIN);
  });

  it("sends a session signed with another secret to the login", async () => {
    await signIn();
    process.env.ADMIN_SESSION_SECRET = `${SECRET}-rotated`;
    await expect(PanelLayout({ children: null })).rejects.toThrow(LOGIN);
  });

  it("sends a validly signed session to the login once its address is off the list", async () => {
    await signIn();
    process.env.ADMIN_EMAILS = "someone-else@samuh.test";
    expect(allowedEmails()).not.toContain(ME);
    await expect(PanelLayout({ children: null })).rejects.toThrow(LOGIN);
  });

  it("shows the page, the tabs and who is signed in to a member of the team", async () => {
    nav.pathname = `${ADMIN_BASE}/blog/some-post`;
    const { container } = render(await inPanel(<p>the page</p>));
    expect(container.querySelector("main")).toHaveTextContent("the page");
    expect(screen.getByTitle(ME)).toHaveTextContent(ME);
    const tabs = screen.getByRole("navigation", { name: "Admin sections" });
    const links = hrefsIn(tabs);
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href.startsWith(`${ADMIN_BASE}/`), href).toBe(true);
    expect([...tabs.querySelectorAll('[aria-current="page"]')].map((a) => a.getAttribute("href"))).toEqual([`${ADMIN_BASE}/blog`]);
    expect(container.querySelector("form")).toHaveAttribute("action", `${ADMIN_API}/logout`);
    expect(container.querySelector("form")).toHaveAttribute("method", "post");
  });

  it("matches an address on the list whatever its case", async () => {
    await signIn();
    process.env.ADMIN_EMAILS = ME.toUpperCase();
    await expect(PanelLayout({ children: <p>in</p> })).resolves.toBeTruthy();
  });
});

describe("pages that only send the team on", () => {
  it("the admin's index goes to Content", () => {
    expect(() => AdminIndex()).toThrow(`NEXT_REDIRECT ${ADMIN_BASE}/content`);
  });

  it("the old Cards tab goes to the deck's editor under Landing pages", () => {
    const editor = LANDING.find((l) => l.id === "metaphor-cards")!.admin;
    expect(editor).toBeTruthy();
    expect(() => CardsMoved()).toThrow(`NEXT_REDIRECT ${editor}`);
  });
});

describe("the login page", () => {
  it("renders outside the panel, with one h1 and a field for a work email", () => {
    jar.clear();
    const { container } = render(LoginPage());
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    const email = container.querySelector<HTMLInputElement>('input[type="email"]');
    expect(email).not.toBeNull();
    expect(email).toBeRequired();
    expect(container.querySelector('button[type="submit"]')).not.toBeNull();
  });

  it("tells someone whose link ran out to ask for another", () => {
    nav.search = "error=expired";
    const { container } = render(LoginPage());
    expect(container).toHaveTextContent(/expired/i);
  });
});

describe("Content", () => {
  it("lists every page in the schema, each a link to its editor, on the defaults until saved", async () => {
    const { container } = render(await inPanel(await ContentIndex()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    const cards = [...container.querySelectorAll<HTMLAnchorElement>(".adm-pages a")];
    expect(cards.map((a) => a.getAttribute("href"))).toEqual(SCHEMA.map((p) => `${ADMIN_BASE}/content/${p.id}`));
    SCHEMA.forEach((p, i) => {
      expect(cards[i]).toHaveTextContent(p.name);
      expect(cards[i]).toHaveTextContent(`${p.sections.length} sections · defaults`);
    });
  });

  it("says when a page was saved", async () => {
    await savePageContent("about", { head: { title: "Changed" } }, ME);
    const { container } = render(await inPanel(await ContentIndex()));
    const about = container.querySelector(`a[href="${ADMIN_BASE}/content/about"]`)!;
    expect(about).toHaveTextContent(/· saved /);
    expect(about).not.toHaveTextContent("defaults");
  });

  it.each(SCHEMA.map((p) => [p.id, p] as const))("opens the editor for %s, with a section for each in its schema", async (id, schema) => {
    const { container } = render(await inPanel(await ContentPage(props({ page: id }))));
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(textOf(h1[0])).toBe(schema.name);
    expect(container.querySelector(".adm-lede")).toHaveTextContent("Defaults");
    for (const sec of schema.sections) expect(container, sec.label).toHaveTextContent(sec.label);
    expect(screen.getByRole("link", { name: /Open the page/ })).toHaveAttribute("href", schema.path);
  });

  it("shows who saved a page, and the saved words in its fields", async () => {
    const title = "A heading from the admin";
    await savePageContent("about", { head: { title } }, ME);
    const { container } = render(await inPanel(await ContentPage(props({ page: "about" }))));
    expect(container.querySelector(".adm-lede")).toHaveTextContent(`by ${ME}`);
    expect(screen.getByDisplayValue(title)).toBeInTheDocument();
  });

  it("is not found for a page the schema does not have", async () => {
    await expect(ContentPage(props({ page: "no-such-page" }))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("every page in the schema opens a page that exists on the site", () => {
    const dead = SCHEMA.filter((p) => !isStaticRoute(parts(p.path).pathname)).map((p) => `${p.id}: ${p.path}`);
    expect(dead).toEqual([]);
  });
});

describe("Blog", () => {
  it("lists every post on disk with its status, and counts the published", async () => {
    const files = filePosts();
    const { container } = render(await inPanel(await BlogIndex()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector(".adm-lede")).toHaveTextContent(`${files.length} posts, ${files.filter((p) => p.status === "published").length} published`);
    const rows = [...container.querySelectorAll("tbody tr")];
    expect(rows).toHaveLength(files.length);
    expect(rows.map((r) => r.querySelector("a")!.getAttribute("href")).sort()).toEqual(files.map((p) => `${ADMIN_BASE}/blog/${p.slug}`).sort());
    for (const r of rows) expect(r).toHaveTextContent("Repo file");
    expect(screen.getByRole("link", { name: /New post/ })).toHaveAttribute("href", `${ADMIN_BASE}/blog/new`);
  });

  it("shows a post saved in the admin once, as the admin's, in place of its file", async () => {
    const file = filePosts().find((p) => p.type !== "research")!;
    await savePost({ ...ARTICLE, slug: file.slug }, ME);
    const added = await savePost({ ...ARTICLE, title: "Only in the admin", status: "draft" }, ME);
    const { container } = render(await inPanel(await BlogIndex()));
    const rows = [...container.querySelectorAll("tbody tr")];
    expect(rows).toHaveLength(filePosts().length + 1);
    const row = (slug: string) => rows.filter((r) => r.querySelector("a")!.getAttribute("href") === `${ADMIN_BASE}/blog/${slug}`);
    expect(row(file.slug)).toHaveLength(1);
    expect(row(file.slug)[0]).toHaveTextContent("Admin");
    expect(row(file.slug)[0]).toHaveTextContent(ARTICLE.title);
    expect(row(added.slug)[0]).toHaveTextContent("draft");
  });

  it("opens a new post as an untitled draft", async () => {
    const { container } = render(await inPanel(NewPost()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector(".adm-lede")).toHaveTextContent("New post");
    expect(screen.getByLabelText("Title")).toHaveValue("");
  });

  it("opens a post from a file, and says saving makes an admin copy", async () => {
    const file = filePosts().find((p) => p.type === "video")!;
    const { container } = render(await inPanel(await EditPost(props({ slug: file.slug }))));
    expect(textOf(container.querySelector("h1"))).toBe(file.title);
    expect(container.querySelector(".adm-lede")).toHaveTextContent(/Repo file/);
    expect(screen.getByLabelText("Title")).toHaveValue(file.title);
  });

  it("opens a post saved in the admin, with who saved it and a link to the live post", async () => {
    const post = await savePost(ARTICLE, ME);
    const { container } = render(await inPanel(await EditPost(props({ slug: post.slug }))));
    expect(textOf(container.querySelector("h1"))).toBe(ARTICLE.title);
    expect(container.querySelector(".adm-lede")).toHaveTextContent(`by ${ME}`);
    expect(screen.getByRole("link", { name: /Open the post/ })).toHaveAttribute("href", `/insights/${post.slug}`);
  });

  it.each([
    ["an unknown slug", () => "no-such-post"],
    ["the research entry, which is a link out and has no editor", () => filePosts().find((p) => p.type === "research")!.slug],
  ])("is not found for %s", async (_name, slug) => {
    await expect(EditPost(props({ slug: slug() }))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("Careers", () => {
  it("says there are no postings yet", async () => {
    const { container } = render(await inPanel(await CareersIndex()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector(".adm-lede")).toHaveTextContent("0 postings, 0 open");
    expect(container.querySelector("tbody")).toHaveTextContent("No postings yet.");
    expect(screen.getByRole("link", { name: /New posting/ })).toHaveAttribute("href", `${ADMIN_BASE}/careers/new`);
  });

  it("lists every posting, open or not, and counts the open ones", async () => {
    const open = await saveJob(ROLE, ME);
    const draft = await saveJob({ ...ROLE, title: "Draft role", status: "draft", posted: "" }, ME);
    const { container } = render(await inPanel(await CareersIndex()));
    expect(container.querySelector(".adm-lede")).toHaveTextContent("2 postings, 1 open");
    const links = hrefsIn(container.querySelector("tbody")!);
    expect(links.sort()).toEqual([`${ADMIN_BASE}/careers/${draft.slug}`, `${ADMIN_BASE}/careers/${open.slug}`].sort());
    const row = container.querySelector(`a[href="${ADMIN_BASE}/careers/${draft.slug}"]`)!.closest("tr")!;
    expect(row).toHaveTextContent("draft");
    expect(row).toHaveTextContent("not yet");
  });

  it("counts one posting in the singular", async () => {
    await saveJob(ROLE, ME);
    const { container } = render(await inPanel(await CareersIndex()));
    expect(container.querySelector(".adm-lede")).toHaveTextContent("1 posting, 1 open");
  });

  it("opens a new posting as an untitled draft", async () => {
    const { container } = render(await inPanel(NewJob()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(textOf(container.querySelector("h1"))).toBe("Untitled");
  });

  it("opens a saved posting, with a link to the role when it is open", async () => {
    const job = await saveJob(ROLE, ME);
    const { container } = render(await inPanel(await EditJob(props({ slug: job.slug }))));
    expect(textOf(container.querySelector("h1"))).toBe(ROLE.title);
    expect(hrefsIn(container)).toContain(`/careers/${job.slug}`);
  });

  it("is not found for a posting that does not exist", async () => {
    await expect(EditJob(props({ slug: "no-such-role" }))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("Landing pages", () => {
  it("lists every landing page, each a link to its editor or to the page", async () => {
    const { container } = render(await inPanel(LandingIndex()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    const cards = [...container.querySelectorAll<HTMLAnchorElement>(".adm-pages a")];
    expect(cards.map((a) => a.getAttribute("href"))).toEqual(LANDING.map((l) => l.admin ?? l.path));
    LANDING.forEach((l, i) => {
      expect(cards[i]).toHaveTextContent(l.name);
      expect(cards[i]).toHaveTextContent(l.path);
    });
  });

  it("every landing page is a page on the site", () => {
    expect(LANDING.filter((l) => !isStaticRoute(l.path)).map((l) => l.path)).toEqual([]);
  });

  it("the deck's editor shows the cards in the code until a list is saved, and links the page", async () => {
    const page = LANDING.find((l) => l.id === "metaphor-cards")!;
    const { container } = render(await inPanel(await CardsPage()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(textOf(container.querySelector("h1"))).toBe(page.name);
    expect(container.querySelector(".adm-lede")).toHaveTextContent("Showing the two in the code.");
    expect(defaultCards()).toHaveLength(2);
    expect(within(container.querySelector<HTMLElement>(".adm-lede")!).getByRole("link")).toHaveAttribute("href", page.path);
    for (const card of defaultCards()) expect(screen.getByDisplayValue(card.name)).toBeInTheDocument();
  });

  it("the deck's editor lists what visitors shared", async () => {
    const card = defaultCards()[0];
    await addReflection({ card: card.name, text: "This is us on a Monday.", by: "visitor", shown: false });
    const { container } = render(await inPanel(await CardsPage()));
    const responses = container.querySelector<HTMLElement>('section[aria-labelledby="responses-title"]')!;
    expect(responses).toHaveTextContent("This is us on a Monday.");
    expect(responses).toHaveTextContent(card.name);
  });
});

describe("Brand", () => {
  it("renders the style guide with one h1", async () => {
    const { container } = render(await inPanel(BrandPage()));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelectorAll("h2").length).toBeGreaterThan(0);
  });

  it("offers each logo file as a download, and every one is in public/", async () => {
    const { container } = render(await inPanel(BrandPage()));
    const files = [...container.querySelectorAll("a[download]")].map((a) => a.getAttribute("href") ?? "");
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !isPublicFile(f))).toEqual([]);
  });

  it("gives every image an alt, and shows only files in public/", async () => {
    const { container } = render(await inPanel(BrandPage()));
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs.every((i) => i.hasAttribute("alt"))).toBe(true);
    expect(imgs.map((i) => i.getAttribute("src") ?? "").filter((src) => isInternal(src) && !isPublicFile(src))).toEqual([]);
  });

  it("states the no em dash rule without breaking it", async () => {
    const { container } = render(await inPanel(BrandPage()));
    expect(container).toHaveTextContent("Em dashes. Anywhere.");
    expect(container.textContent).not.toContain("\u2014");
  });

  // BUG: the "Style picker" button links to /design<hash>
  // (src/app/hq-7h3k/(panel)/brand/page.tsx:56). /design went on
  // 21 October 2026 (CLAUDE.md, "The site is at the root") and
  // next.config.ts redirects it to the home, so the button opens the home
  // page, not a style picker. Kept failing-on-purpose until the button
  // goes or points at something that exists. The link today:
  // `/design${LOCKED_HASH}`.
  it.fails("links only to pages that exist", async () => {
    const { container } = render(await inPanel(BrandPage()));
    const main = container.querySelector("main")!;
    const dead = hrefsIn(main).filter(isInternal).filter((href) => !isStaticRoute(parts(href).pathname) && !isPublicFile(parts(href).pathname));
    expect(dead).toEqual([]);
  });
});
