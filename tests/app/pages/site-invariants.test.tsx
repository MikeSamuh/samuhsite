import "./_mocks";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { nav } from "../../setup/dom";
import sitemap from "@/app/sitemap";
import { saveJob } from "@/lib/admin/jobs";
import { DEFAULTS } from "@/lib/content/defaults";
import { publishedPosts } from "@/lib/insights";
import { SITE_URL } from "@/lib/seo";
import { CAREERS_PATH, ROUTES } from "@/lib/site";
import { LANDING_CARDS, STATIC_PAGES, hrefsIn, inSite, isInternal, isPublicFile, isStaticRoute, parts, props } from "./_kit";

/** What must hold on every public page at once: links, the sitemap, the
 *  copy rules and images. Each page is rendered once, inside the public
 *  shell, with the code's defaults, one open role and the posts on disk. */

interface Seen {
  path: string;
  /** every href, as written */
  hrefs: string[];
  /** the hrefs in the shell's header and footer */
  shell: string[];
  anchorsWithoutHref: number;
  ids: Set<string>;
  text: string;
  html: string;
  /** alt, aria-label, title and placeholder values */
  labels: string[];
  images: { src: string; hasAlt: boolean }[];
  h1: number;
  emptyHeadings: number;
}

const JOB = { title: "Team Coach", type: "Full-time", summary: "A role for the link checks.", html: "<p>The work.</p>", apply: "https://example.com/apply", status: "open", location: "New York", remote: true };

async function look(path: string, page: ReactElement): Promise<Seen> {
  nav.pathname = path;
  const { container, unmount } = render(await inSite(page));
  const seen: Seen = {
    path,
    hrefs: hrefsIn(container),
    shell: hrefsIn(container.querySelector("header")!).concat(hrefsIn(container.querySelector("footer")!)),
    anchorsWithoutHref: container.querySelectorAll("a:not([href])").length,
    ids: new Set([...container.querySelectorAll("[id]")].map((e) => e.id)),
    text: container.textContent ?? "",
    html: container.innerHTML,
    labels: [...container.querySelectorAll("[alt], [aria-label], [title], [placeholder]")].flatMap((e) => ["alt", "aria-label", "title", "placeholder"].map((a) => e.getAttribute(a) ?? "")),
    images: [...container.querySelectorAll("img")].map((img) => ({ src: img.getAttribute("src") ?? "", hasAlt: img.hasAttribute("alt") })),
    h1: container.querySelectorAll("h1").length,
    emptyHeadings: [...container.querySelectorAll("h1, h2, h3, h4")].filter((x) => !(x.textContent ?? "").trim()).length,
  };
  unmount();
  return seen;
}

let seenOnce: Promise<{ pages: Seen[]; jobSlug: string; postSlugs: string[] }> | undefined;

/** Every public page, rendered once for the whole file. The store is
 *  emptied before each test, so the role is saved again each time. */
async function survey() {
  const job = await saveJob(JOB, "test@samuh.org");
  seenOnce ??= (async () => {
    const pages: Seen[] = [];
    for (const p of STATIC_PAGES) pages.push(await look(p.path, await (await p.load()).default()));
    pages.push(await look(LANDING_CARDS.path, await (await import("@/app/(site)/l/metaphor-cards/page")).default()));
    const { default: JobPage } = await import("@/app/(site)/careers/[slug]/page");
    pages.push(await look(`${CAREERS_PATH}/${job.slug}`, await JobPage(props({ slug: job.slug }))));
    // one episode and one article stand for the posts here; every post is
    // rendered in insights.test.tsx
    const posts = (await publishedPosts()).filter((p) => p.type !== "research");
    const { default: PostPage } = await import("@/app/(site)/insights/[slug]/page");
    for (const post of [posts.find((p) => p.type === "video" && (p.episode ?? 0) > 1), posts.find((p) => p.type === "article")]) {
      if (post) pages.push(await look(`${ROUTES.insights}/${post.slug}`, await PostPage(props({ slug: post.slug }))));
    }
    return { pages, jobSlug: job.slug, postSlugs: posts.map((p) => p.slug) };
  })();
  return seenOnce;
}

/** The files /download/<slug> sends a reader to, by slug. */
const DOWNLOADS = new Map<string, string>([
  ["case-study", DEFAULTS.home.case.url],
  ...DEFAULTS.insights.cases.items.map((it) => [it.slug, it.url] as [string, string]),
]);

describe("links on every public page", () => {
  it("the survey covers every page and the shell on each", async () => {
    const { pages } = await survey();
    expect(pages.length).toBeGreaterThanOrEqual(STATIC_PAGES.length + 3);
    for (const p of pages) expect(p.shell.length, p.path).toBeGreaterThan(0);
  });

  it("every anchor has an href, and it is a path, a fragment with a name, or a full URL", async () => {
    const { pages } = await survey();
    for (const p of pages) {
      expect(p.anchorsWithoutHref, p.path).toBe(0);
      for (const href of p.hrefs) {
        expect(href, `${p.path}: ${href}`).not.toBe("#");
        expect(href, `${p.path}: ${href}`).toMatch(/^(\/|#.|[a-z][a-z0-9+.-]*:.)/);
      }
    }
  });

  it("every internal href points at a page, a post, an open role, a download or a file in public/", async () => {
    const { pages, jobSlug, postSlugs } = await survey();
    const dead: string[] = [];
    for (const p of pages) {
      for (const href of p.hrefs.filter(isInternal)) {
        const { pathname } = parts(href);
        const [, first, second, ...rest] = pathname.split("/");
        const ok =
          isStaticRoute(pathname) ||
          (rest.length === 0 && `/${first}` === ROUTES.insights && postSlugs.includes(second)) ||
          (rest.length === 0 && `/${first}` === CAREERS_PATH && second === jobSlug) ||
          (rest.length === 0 && first === "download" && isPublicFile(DOWNLOADS.get(second) ?? "/missing")) ||
          isPublicFile(pathname);
        if (!ok) dead.push(`${p.path}: ${href}`);
      }
    }
    expect(dead).toEqual([]);
  });

  it("every fragment on an internal href names an id on the page it points at", async () => {
    const { pages } = await survey();
    const byPath = new Map(pages.map((p) => [p.path, p]));
    const dead: string[] = [];
    for (const p of pages) {
      for (const href of p.hrefs) {
        if (!isInternal(href) && !href.startsWith("#")) continue;
        const { pathname, hash } = href.startsWith("#") ? { pathname: p.path, hash: href.slice(1) } : parts(href);
        // "#top" is the top of the document in every browser, with or without an element of that name
        if (!hash || hash === "top") continue;
        const target = byPath.get(pathname);
        if (target && !target.ids.has(hash)) dead.push(`${p.path}: ${href}`);
      }
    }
    expect(dead).toEqual([]);
  });

  it("every ?interest= on a link to Contact is an interest the form knows", async () => {
    const { pages } = await survey();
    const known = DEFAULTS.contact.form.interests.map((i) => i.key);
    const asked = new Set<string>();
    for (const p of pages) {
      for (const href of p.hrefs.filter(isInternal)) {
        const { pathname, query } = parts(href);
        const interest = query.get("interest");
        if (interest === null) continue;
        expect(pathname, href).toBe(ROUTES.contact);
        asked.add(interest);
      }
    }
    expect(asked.size).toBeGreaterThan(0);
    expect([...asked].filter((k) => !known.includes(k))).toEqual([]);
  });

  it("every page the nav and the footer link to is in the sitemap", async () => {
    const { pages } = await survey();
    const listed = new Set((await sitemap()).map((e) => e.url));
    const linked = new Set(pages.flatMap((p) => p.shell).filter(isInternal).map((href) => parts(href).pathname));
    expect(linked.size).toBeGreaterThan(Object.keys(ROUTES).length - 2);
    const missing = [...linked].filter((pathname) => !listed.has(`${SITE_URL}${pathname}`));
    expect(missing).toEqual([]);
  });

  it("the shell's links are the same on every page", async () => {
    const { pages } = await survey();
    const first = [...new Set(pages[0].shell)].sort();
    for (const p of pages) expect([...new Set(p.shell)].sort(), p.path).toEqual(first);
  });
});

describe("headings on every public page", () => {
  it("there is exactly one h1, in the shell as out of it", async () => {
    const { pages } = await survey();
    // the landing page has none: see the failing-on-purpose test in public-pages.test.tsx
    const counted = pages.filter((p) => p.path !== LANDING_CARDS.path);
    expect(counted.filter((p) => p.h1 !== 1).map((p) => `${p.path}: ${p.h1}`)).toEqual([]);
  });

  it("no heading is empty", async () => {
    const { pages } = await survey();
    // /solutions has one: see the failing-on-purpose test in tests/app/layout/pages.test.tsx
    const counted = pages.filter((p) => p.path !== ROUTES.solutions);
    expect(counted.filter((p) => p.emptyHeadings > 0).map((p) => p.path)).toEqual([]);
  });
});

describe("copy on every public page", () => {
  it("has no em dash, in the text or in a label", async () => {
    const { pages } = await survey();
    const found: string[] = [];
    for (const p of pages) {
      for (const s of [p.text, ...p.labels]) {
        const at = s.indexOf("\u2014");
        if (at >= 0) found.push(`${p.path}: ${s.slice(Math.max(0, at - 40), at + 40)}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("holds no email address and no mailto in its markup, only the forms' example addresses", async () => {
    // a harvester reads the markup; <Email> shows the address without it (src/lib/email-guard.ts)
    const { pages } = await survey();
    const found: string[] = [];
    for (const p of pages) {
      if (p.html.includes("mailto:")) found.push(`${p.path}: mailto:`);
      for (const a of p.html.match(/[A-Za-z0-9._%+-]+(?:@|&#64;|%40)[A-Za-z0-9.-]+\.[a-z]{2,}/g) ?? []) if (!a.endsWith("@company.com")) found.push(`${p.path}: ${a}`);
    }
    expect(found).toEqual([]);
  });

  it("has no TODO(content) with the defaults, shown or hidden", async () => {
    const { pages } = await survey();
    expect(pages.filter((p) => p.html.includes("TODO(content)")).map((p) => p.path)).toEqual([]);
  });
});

describe("images on every public page", () => {
  it("each has an alt attribute", async () => {
    const { pages } = await survey();
    for (const p of pages) expect(p.images.filter((i) => !i.hasAlt).map((i) => i.src), p.path).toEqual([]);
  });

  it("each one served by the site is a file in public/", async () => {
    const { pages } = await survey();
    const missing = new Set<string>();
    let local = 0;
    for (const p of pages) {
      for (const { src } of p.images.filter((i) => isInternal(i.src))) {
        local++;
        if (!isPublicFile(parts(src).pathname)) missing.add(`${p.path}: ${src}`);
      }
    }
    expect(local).toBeGreaterThan(0);
    expect([...missing]).toEqual([]);
  });
});
