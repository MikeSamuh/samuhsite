import "./_mocks";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import InsightsPage, { generateMetadata as indexMetadata } from "@/app/(site)/insights/page";
import PostPage, { dynamicParams, generateMetadata, generateStaticParams } from "@/app/(site)/insights/[slug]/page";
import { savePost } from "@/lib/admin/posts";
import { DEFAULTS } from "@/lib/content/defaults";
import { savePageContent } from "@/lib/content/content";
import { ARTICLE_COVER, filePosts, formatDate, timeLabel, type Post } from "@/lib/insights";
import { breadcrumbLd, pageMeta, postLd } from "@/lib/seo";
import { ROUTES } from "@/lib/site";
import { hrefsIn, props, textOf } from "./_kit";

/** /insights and /insights/<slug>. The posts are the files in
 *  content/insights plus whatever a test saves to the store. */

const w = DEFAULTS.insights.post;
const BY = "test@samuh.org";

/** What ships from the files alone: published, dated, newest first. */
const shipped = (): Post[] => filePosts().filter((p) => p.status === "published" && p.date);
/** The posts with a page of their own: all that ship but the research entry. */
const routable = (): Post[] => shipped().filter((p) => p.type !== "research");
const held = (): Post[] => filePosts().filter((p) => p.status !== "published");
const hrefOf = (p: Pick<Post, "slug">) => `${ROUTES.insights}/${p.slug}`;
const ld = (container: HTMLElement) => [...container.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? "null") as unknown);
/** undefined fields dropped, as JSON does on the page */
const asJson = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;

const ARTICLE = { title: "A post from the admin", type: "article", status: "published", date: "2026-12-01", author: "Rahul Varma", summary: "Saved in a test.", tags: ["rituals"], readTime: "3 min", html: "<p>The body from the editor.</p>" };

describe("the posts on disk", () => {
  it("include episodes, articles, the research entry, and posts that are held back", () => {
    expect(routable().some((p) => p.type === "video")).toBe(true);
    expect(routable().some((p) => p.type === "article")).toBe(true);
    expect(shipped().filter((p) => p.type === "research")).toHaveLength(1);
    expect(held().length).toBeGreaterThan(0);
  });
});

describe("/insights", () => {
  it("lists every published post once, and none that is a draft or in review", async () => {
    const { container } = render(await InsightsPage());
    const links = hrefsIn(container.querySelector("#feed")!);
    expect(links.sort()).toEqual(routable().map(hrefOf).sort());
    for (const p of held()) expect(links).not.toContain(hrefOf(p));
    const n = routable().length;
    expect(container.querySelector(".ins-count")).toHaveTextContent(`${n} of ${n}`);
  });

  it("puts the newest post first", async () => {
    const { container } = render(await InsightsPage());
    const dates = routable().map((p) => p.date).sort();
    const first = routable().find((p) => p.date === dates.at(-1))!;
    expect(hrefsIn(container.querySelector("#feed")!)[0]).toBe(hrefOf(first));
  });

  it("gives the research its own section, as the report's card and not a post page", async () => {
    const { container } = render(await InsightsPage());
    const research = container.querySelector<HTMLElement>("#research")!;
    expect(within(research).getByRole("heading", { level: 2 })).toHaveTextContent(DEFAULTS.insights.research.title);
    expect(hrefsIn(research)).toEqual(expect.arrayContaining([DEFAULTS.global.report.pdf, DEFAULTS.global.report.page]));
    const entry = shipped().find((p) => p.type === "research")!;
    expect(hrefsIn(container)).not.toContain(hrefOf(entry));
  });

  it("links each case study that has a file through its counted download", async () => {
    const { container } = render(await InsightsPage());
    const cases = container.querySelector<HTMLElement>("#case-studies")!;
    const withFile = DEFAULTS.insights.cases.items.filter((it) => it.url);
    expect(withFile.length).toBeGreaterThan(0);
    expect(hrefsIn(cases)).toEqual(withFile.map((it) => `/download/${it.slug}`));
    for (const it of withFile) expect(cases).toHaveTextContent(it.title);
  });

  it("leaves the case studies out when none has a file", async () => {
    await savePageContent("insights", { cases: { items: DEFAULTS.insights.cases.items.map((it) => ({ ...it, url: "" })) } }, BY);
    const { container } = render(await InsightsPage());
    expect(container.querySelector("#case-studies")).toBeNull();
  });

  it("carries the anchors the nav's Articles and Videos land on", async () => {
    const { container } = render(await InsightsPage());
    for (const id of ["articles", "videos", "research", "case-studies"]) expect(container.querySelector(`#${id}`), id).not.toBeNull();
  });

  it("shows a post published in the admin, and not one saved as a draft", async () => {
    const live = await savePost(ARTICLE, BY);
    const draft = await savePost({ ...ARTICLE, title: "Not ready", status: "draft" }, BY);
    const { container } = render(await InsightsPage());
    const links = hrefsIn(container.querySelector("#feed")!);
    expect(links).toContain(hrefOf(live));
    expect(links).not.toContain(hrefOf(draft));
    expect(screen.getByRole("heading", { level: 3, name: ARTICLE.title })).toBeInTheDocument();
  });

  it("takes its metadata from the content layer, at the Insights route", async () => {
    expect(await indexMetadata()).toEqual(pageMeta({ title: DEFAULTS.insights.meta.title, description: DEFAULTS.insights.meta.description, path: ROUTES.insights }));
  });
});

describe("/insights/[slug]", () => {
  it("builds a page for every published post but the research entry", async () => {
    const params = await generateStaticParams();
    expect(params.map((p) => p.slug).sort()).toEqual(routable().map((p) => p.slug).sort());
    expect(dynamicParams).toBe(true);
  });

  it("adds a post published in the admin to the pages it builds", async () => {
    const live = await savePost(ARTICLE, BY);
    expect((await generateStaticParams()).map((p) => p.slug)).toContain(live.slug);
  });

  it("renders every post with one h1, its title, and no em dash", async () => {
    const bad: string[] = [];
    for (const post of routable()) {
      const { container, unmount } = render(await PostPage(props({ slug: post.slug })));
      const h1 = container.querySelectorAll("h1");
      if (h1.length !== 1 || textOf(h1[0]) !== post.title.replace(/\s+/g, " ").trim()) bad.push(`${post.slug}: h1`);
      if ((container.textContent ?? "").includes("\u2014")) bad.push(`${post.slug}: em dash`);
      if (container.innerHTML.includes("TODO(content)")) bad.push(`${post.slug}: TODO(content)`);
      unmount();
    }
    expect(bad).toEqual([]);
  });

  it("shows an episode with its player, its details and the link to YouTube", async () => {
    const post = routable().find((p) => p.type === "video" && p.videoId && p.duration)!;
    const { container } = render(await PostPage(props({ slug: post.slug })));
    expect(screen.getByRole("button", { name: `Play video: ${post.title}` })).toBeInTheDocument();
    expect(container.querySelector(".eyebrow")).toHaveTextContent(`${w.video} · ${w.episode} ${post.episode}`);
    const meta = container.querySelector<HTMLElement>(".ins-meta")!;
    expect(meta).toHaveTextContent(post.author);
    expect(meta).toHaveTextContent(formatDate(post.date));
    expect(meta).toHaveTextContent(timeLabel(post, w));
    expect(within(meta).getByText(formatDate(post.date))).toHaveAttribute("datetime", post.date);
    expect(screen.getByRole("link", { name: new RegExp(w.youtube) })).toHaveAttribute("href", post.videoUrl);
  });

  it("links an episode to the one before and the one after, by number", async () => {
    const eps = routable().filter((p) => p.episode);
    const post = eps.find((p) => eps.some((q) => q.episode === p.episode! - 1) && eps.some((q) => q.episode === p.episode! + 1))!;
    const prev = eps.find((q) => q.episode === post.episode! - 1)!;
    const next = eps.find((q) => q.episode === post.episode! + 1)!;
    render(await PostPage(props({ slug: post.slug })));
    const links = hrefsIn(screen.getByRole("navigation", { name: "Episodes" }));
    expect(links).toEqual([hrefOf(prev), hrefOf(next)]);
  });

  it("offers up to three related posts, never the post itself, and the way back", async () => {
    const post = routable()[0];
    const { container } = render(await PostPage(props({ slug: post.slug })));
    const related = container.querySelector<HTMLElement>(".ins-related-sec")!;
    expect(within(related).getByRole("heading", { level: 2 })).toHaveTextContent(w.relatedTitle);
    const cards = hrefsIn(related.querySelector(".ins-feed")!);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(3);
    expect(cards).not.toContain(hrefOf(post));
    expect(within(related).getByRole("link", { name: new RegExp(w.all) })).toHaveAttribute("href", ROUTES.insights);
  });

  it("publishes the post and its trail as structured data", async () => {
    const post = routable().find((p) => p.type === "video")!;
    const { container } = render(await PostPage(props({ slug: post.slug })));
    const blocks = ld(container);
    expect(blocks).toContainEqual(asJson(postLd(post)));
    expect(blocks).toContainEqual(breadcrumbLd([{ name: "Home", path: ROUTES.home }, { name: "Insights", path: ROUTES.insights }, { name: post.title, path: hrefOf(post) }]));
  });

  it("gives a post its own metadata: canonical path, cover and article details", async () => {
    const post = routable().find((p) => p.type === "video" && p.cover)!;
    expect(await generateMetadata(props({ slug: post.slug }))).toEqual(
      pageMeta({ title: post.title, description: post.summary, path: hrefOf(post), image: post.cover, article: { publishedTime: post.date, authors: [post.author] } }),
    );
  });

  it("shares an article that has no cover of its own with the site's article cover", async () => {
    const live = await savePost(ARTICLE, BY);
    const meta = await generateMetadata(props({ slug: live.slug }));
    expect(meta.twitter).toMatchObject({ images: [ARTICLE_COVER] });
    expect(meta.alternates?.canonical).toBe(hrefOf(live));
  });

  it("renders a post written in the admin from its HTML", async () => {
    const live = await savePost(ARTICLE, BY);
    const { container } = render(await PostPage(props({ slug: live.slug })));
    expect(textOf(container.querySelector("h1"))).toBe(ARTICLE.title);
    expect(container.querySelector(".ins-rich")).toHaveTextContent("The body from the editor.");
    expect(container.querySelector(".eyebrow")).toHaveTextContent(w.article);
    expect(container.querySelector(".ins-meta")).toHaveTextContent(`${ARTICLE.readTime} ${w.read}`);
  });

  it("lets the admin's post replace the file with the same slug", async () => {
    const file = routable()[0];
    const title = "The file, rewritten in the admin";
    await savePost({ ...ARTICLE, slug: file.slug, title }, BY);
    const { container } = render(await PostPage(props({ slug: file.slug })));
    expect(textOf(container.querySelector("h1"))).toBe(title);
  });

  it.each([
    ["an unknown slug", () => "no-such-post"],
    ["a draft or a post in review", () => held()[0].slug],
    ["the research entry", () => shipped().find((p) => p.type === "research")!.slug],
  ])("is not found for %s", async (_name, slug) => {
    await expect(PostPage(props({ slug: slug() }))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("gives no metadata for a slug that is not a post", async () => {
    expect(await generateMetadata(props({ slug: "no-such-post" }))).toEqual({});
    expect(await generateMetadata(props({ slug: held()[0].slug }))).toEqual({});
  });

  it("stops serving a post once the admin takes it back to draft", async () => {
    const file = routable()[0];
    await savePost({ ...ARTICLE, slug: file.slug, status: "draft" }, BY);
    await expect(PostPage(props({ slug: file.slug }))).rejects.toThrow("NEXT_NOT_FOUND");
    expect((await generateStaticParams()).map((p) => p.slug)).not.toContain(file.slug);
  });
});
