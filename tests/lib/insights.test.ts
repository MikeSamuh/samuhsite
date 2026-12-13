import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { StoredPost } from "@/lib/admin/posts";
import { TOPICS, type Post } from "@/lib/insights-shared";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

/** The loader reads content/insights under the working directory, once, at
 *  import. Each test builds the directory it needs, points the working
 *  directory at it and imports the module again. */
const roots: string[] = [];

function site(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "insights-test-"));
  roots.push(root);
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(root, "content", "insights", name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return root;
}

async function load(root: string) {
  vi.spyOn(process, "cwd").mockReturnValue(root);
  vi.resetModules();
  const insights = await import("@/lib/insights");
  const { store } = await import("@/lib/admin/store");
  // After vi.resetModules() the setup's own reset no longer reaches the
  // store the mocked module holds (it empties a fresh copy of the helper),
  // so a post stored by one test would still be there in the next.
  for (const key of await store().list("")) await store().del(key);
  return { insights, store: store() };
}

afterAll(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

const mdx = (front: string[], body = "Body.") => `---\n${front.join("\n")}\n---\n\n${body}\n`;

const stored = (over: Partial<StoredPost> = {}): StoredPost => ({
  slug: "from-the-admin",
  title: "From the admin",
  type: "article",
  status: "published",
  date: "2026-01-10",
  author: "Mike",
  summary: "",
  tags: [],
  html: "<p>Hello</p>",
  createdAt: "2026-01-10T00:00:00.000Z",
  updatedAt: "2026-01-10T00:00:00.000Z",
  updatedBy: "mike@example.com",
  ...over,
});

const slugs = (posts: Post[]) => posts.map((p) => p.slug);

describe("a post file", () => {
  const FILES = {
    "episode-one.mdx": mdx(
      [
        'title: "Introduction"',
        'slug: "introduction"',
        "episode: 1",
        'date: "2023-05-19"',
        "type: video",
        "author: Rahul Varma",
        'videoUrl: "https://www.youtube.com/watch?v=sAv65oo9qpc"',
        'duration: "2:36"',
        'cover: "/insights/episode-01.jpg"',
        "tags: [capacity, team practices]",
        'summary: "A summary with a # in it"',
        "transcript: transcripts/episode-01.srt",
      ],
      "## From Rahul\n\nAs posted.",
    ),
    "no-slug.mdx": mdx(['title: "No slug"', "status: published    # linked today", 'date: "2024-10-01"   # day unknown', "readTime: 3 min", "tags: []", "not a key line", "wp-slug: ignored"]),
    "bare.mdx": "---\ntitle: \"Open quote\n---\n",
    "notes.txt": "not a post",
  };

  it("is read into a post: strings, the episode as a number, the tags as a list, the body trimmed", async () => {
    const { insights } = await load(site(FILES));
    const post = insights.filePosts().find((p) => p.slug === "introduction");
    expect(post).toEqual({
      slug: "introduction",
      title: "Introduction",
      type: "video",
      status: "published",
      date: "2023-05-19",
      author: "Rahul Varma",
      summary: "A summary with a # in it",
      tags: ["capacity", "team practices"],
      cover: "/insights/episode-01.jpg",
      episode: 1,
      videoUrl: "https://www.youtube.com/watch?v=sAv65oo9qpc",
      videoId: "sAv65oo9qpc",
      duration: "2:36",
      readTime: undefined,
      externalUrl: undefined,
      transcript: "transcripts/episode-01.srt",
      body: "## From Rahul\n\nAs posted.",
    });
  });

  it("reads only the .mdx files", async () => {
    const { insights } = await load(site(FILES));
    expect(slugs(insights.filePosts()).sort()).toEqual(["bare", "introduction", "no-slug"]);
  });

  it("takes its slug from the file name when it names none, and drops a comment after a value", async () => {
    const { insights } = await load(site(FILES));
    const post = insights.filePosts().find((p) => p.slug === "no-slug");
    expect(post).toMatchObject({ title: "No slug", status: "published", date: "2024-10-01", readTime: "3 min", tags: [], type: "article" });
    expect(post?.episode).toBeUndefined();
    expect(post?.videoId).toBeUndefined();
  });

  it("is an article in draft, with empty fields, when it says nothing else", async () => {
    const { insights } = await load(site(FILES));
    expect(insights.filePosts().find((p) => p.slug === "bare")).toMatchObject({
      title: "Open quote",
      type: "article",
      status: "draft",
      date: "",
      author: "",
      summary: "",
      tags: [],
      body: "",
    });
  });

  it("is published without saying so when it is a video", async () => {
    const { insights } = await load(site({ "v.mdx": mdx(["type: video"]), "a.mdx": mdx(["type: article"]), "d.mdx": mdx(["type: video", "status: draft"]) }));
    const status = Object.fromEntries(insights.filePosts().map((p) => [p.slug, p.status]));
    expect(status).toEqual({ v: "published", a: "draft", d: "draft" });
  });

  it("has a video id only when the link carries an eleven-character v=", async () => {
    const { insights } = await load(
      site({
        "a.mdx": mdx(['videoUrl: "https://www.youtube.com/watch?list=x&v=abcdefghijk&t=3"']),
        "b.mdx": mdx(['videoUrl: "https://youtu.be/abcdefghijk"']),
        "c.mdx": mdx(['videoUrl: "https://www.youtube.com/watch?v=short"']),
      }),
    );
    const ids = Object.fromEntries(insights.filePosts().map((p) => [p.slug, p.videoId]));
    expect(ids).toEqual({ a: "abcdefghijk", b: undefined, c: undefined });
  });

  it("without frontmatter stops the read, naming the file", async () => {
    const { insights } = await load(site({ "broken.mdx": "Just words.\n" }));
    expect(() => insights.filePosts()).toThrow("no frontmatter in broken.mdx");
  });

  it("is read from disk once", async () => {
    const root = site(FILES);
    const { insights } = await load(root);
    const first = insights.filePosts();
    fs.writeFileSync(path.join(root, "content", "insights", "late.mdx"), mdx(['title: "Late"']));
    expect(insights.filePosts()).toBe(first);
  });

  it("missing its whole directory does not stop the module loading", async () => {
    const { insights } = await load(site({}));
    expect(insights.ARTICLE_COVER).toBe("/insights/article-cover.jpg");
    expect(() => insights.filePosts()).toThrow();
  });
});

describe("the list", () => {
  const FILES = {
    "ep1.mdx": mdx(["type: video", "episode: 1", 'date: "2023-05-19"', "tags: [capacity]"]),
    "ep2.mdx": mdx(["type: video", "episode: 2", 'date: "2023-05-19"', "tags: [rituals]"]),
    "ep3.mdx": mdx(["type: video", "episode: 3", 'date: "2023-06-01"', "tags: [capacity]"]),
    "article.mdx": mdx(["status: published", 'date: "2025-05-26"', "tags: [measurement]"]),
    "covered.mdx": mdx(["status: published", 'date: "2025-04-01"', 'cover: "/insights/own.jpg"', "tags: [capacity]"]),
    "report.mdx": mdx(["type: research", "status: published", 'date: "2024-10-01"', "tags: [capacity]"]),
    "in-review.mdx": mdx(["status: review", 'date: "2025-07-01"']),
    "draft.mdx": mdx(['date: "2025-08-01"']),
    "undated.mdx": mdx(["status: published"]),
  };

  it("allPosts is every post, newest first, the higher episode first on the same day, the undated last", async () => {
    const { insights } = await load(site(FILES));
    expect(slugs(await insights.allPosts())).toEqual(["draft", "in-review", "article", "covered", "report", "ep3", "ep2", "ep1", "undated"]);
  });

  it("publishedPosts is the published posts that have a date", async () => {
    const { insights } = await load(site(FILES));
    expect(slugs(await insights.publishedPosts())).toEqual(["article", "covered", "report", "ep3", "ep2", "ep1"]);
  });

  it("gives a published article with no cover the shared one, and leaves every other post alone", async () => {
    const { insights } = await load(site(FILES));
    const cover = Object.fromEntries((await insights.publishedPosts()).map((p) => [p.slug, p.cover]));
    expect(cover).toEqual({ article: insights.ARTICLE_COVER, covered: "/insights/own.jpg", report: undefined, ep3: undefined, ep2: undefined, ep1: undefined });
    expect((await insights.allPosts()).find((p) => p.slug === "article")?.cover).toBeUndefined();
  });

  it("puts the admin's posts in the same list", async () => {
    const { insights, store } = await load(site(FILES));
    await store.set("post:from-the-admin", stored());
    const posts = await insights.allPosts();
    expect(slugs(posts)[0]).toBe("from-the-admin");
    expect(posts[0]).toMatchObject({ body: "", html: "<p>Hello</p>", status: "published" });
    expect(posts).toHaveLength(Object.keys(FILES).length + 1);
  });

  it("lets a stored post with a file's slug replace the file", async () => {
    const { insights, store } = await load(site(FILES));
    await store.set("post:draft", stored({ slug: "draft", title: "Now published", date: "2025-08-01" }));
    const posts = await insights.allPosts();
    expect(posts.filter((p) => p.slug === "draft")).toHaveLength(1);
    expect(await insights.getPost("draft")).toMatchObject({ title: "Now published", html: "<p>Hello</p>" });
  });

  it("re-exports the browser's half: the topics and the formatters", async () => {
    const { insights } = await load(site(FILES));
    expect(insights.TOPICS).toEqual(TOPICS);
    expect(insights.formatDate("2023-05-19")).toBe("19 May 2023");
  });

  describe("getPost", () => {
    it("finds a published post by its slug", async () => {
      const { insights } = await load(site(FILES));
      expect((await insights.getPost("ep2"))?.episode).toBe(2);
    });

    it.each(["in-review", "draft", "undated", "nowhere"])("has nothing for %s: only what ships is routable", async (slug) => {
      const { insights } = await load(site(FILES));
      expect(await insights.getPost(slug)).toBeUndefined();
    });
  });

  describe("relatedPosts", () => {
    it("is up to three published posts, those sharing a topic first, in feed order", async () => {
      const { insights } = await load(site(FILES));
      const post = (await insights.getPost("ep1")) as Post;
      expect(slugs(await insights.relatedPosts(post))).toEqual(["covered", "ep3", "article"]);
    });

    it("never holds the post itself, or research", async () => {
      const { insights } = await load(site(FILES));
      const post = (await insights.getPost("ep1")) as Post;
      const all = slugs(await insights.relatedPosts(post, 99));
      expect(all).toEqual(["covered", "ep3", "article", "ep2"]);
    });

    it("takes as many as asked for", async () => {
      const { insights } = await load(site(FILES));
      const post = (await insights.getPost("ep1")) as Post;
      expect(await insights.relatedPosts(post, 1)).toHaveLength(1);
      expect(await insights.relatedPosts(post, 0)).toEqual([]);
    });
  });

  describe("neighbours", () => {
    it("is the episode before and the episode after, by number", async () => {
      const { insights } = await load(site(FILES));
      const { prev, next } = await insights.neighbours((await insights.getPost("ep2")) as Post);
      expect([prev?.slug, next?.slug]).toEqual(["ep1", "ep3"]);
    });

    it("has no previous before the first and no next after the last", async () => {
      const { insights } = await load(site(FILES));
      expect(await insights.neighbours((await insights.getPost("ep1")) as Post)).toMatchObject({ prev: undefined, next: { slug: "ep2" } });
      expect(await insights.neighbours((await insights.getPost("ep3")) as Post)).toMatchObject({ prev: { slug: "ep2" }, next: undefined });
    });

    it("is empty for a post that is not an episode", async () => {
      const { insights } = await load(site(FILES));
      expect(await insights.neighbours((await insights.getPost("article")) as Post)).toEqual({});
    });
  });
});

describe("transcriptText", () => {
  const sentence = (n: number) => `Sentence number ${String(n).padStart(2, "0")} of the talk, wrapped\nby Whisper in the middle.`;
  const TEXT = Array.from({ length: 20 }, (_, i) => sentence(i + 1)).join("\n");
  const FILES = {
    "ep.mdx": mdx(["type: video", "transcript: transcripts/episode-01.srt"]),
    "transcripts/episode-01.txt": TEXT,
    "transcripts/episode-01.srt": "1\n00:00:00,000 --> 00:00:02,000\nSentence\n",
    "short.mdx": mdx(["type: video", "transcript: transcripts/short.srt"]),
    "transcripts/short.txt": "  No full stop at the end\n",
    "lost.mdx": mdx(["type: video", "transcript: transcripts/lost.srt"]),
    "none.mdx": mdx(["type: video"]),
  };
  const bySlug = (posts: Post[], slug: string) => posts.find((p) => p.slug === slug) as Post;

  it("is undefined for a post with no transcript, or whose .txt is not there", async () => {
    const { insights } = await load(site(FILES));
    expect(insights.transcriptText(bySlug(insights.filePosts(), "none"))).toBeUndefined();
    expect(insights.transcriptText(bySlug(insights.filePosts(), "lost"))).toBeUndefined();
  });

  it("reads the .txt beside the .srt, as one paragraph when it is short", async () => {
    const { insights } = await load(site(FILES));
    expect(insights.transcriptText(bySlug(insights.filePosts(), "short"))).toBe("No full stop at the end");
  });

  it("rejoins the wrapped lines and breaks into paragraphs at a sentence end, once past 520 characters", async () => {
    const { insights } = await load(site(FILES));
    const text = insights.transcriptText(bySlug(insights.filePosts(), "ep")) as string;
    const paras = text.split("\n\n");
    expect(paras.length).toBeGreaterThan(1);
    // nothing lost, nothing added: the paragraphs are the text, unwrapped
    expect(paras.join(" ")).toBe(TEXT.replace(/\s*\n\s*/g, " "));
    for (const para of paras) expect(para).toMatch(/\.$/);
    const one = sentence(1).replace("\n", " ").length + 1;
    for (const para of paras.slice(0, -1)) {
      expect(para.length).toBeGreaterThan(520 - 1);
      // it stops at the first sentence end past the mark
      expect(para.length).toBeLessThan(520 + one);
    }
  });
});

describe("the posts in content/insights", () => {
  const real = () => load(process.cwd());

  it("all parse, each under a slug of its own", async () => {
    const { insights } = await real();
    const posts = insights.filePosts();
    const files = fs.readdirSync(path.join(process.cwd(), "content", "insights")).filter((f) => f.endsWith(".mdx"));
    expect(posts).toHaveLength(files.length);
    expect(new Set(slugs(posts)).size).toBe(posts.length);
    for (const post of posts) expect(post.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("each have a title, a known type and status, a date as YYYY-MM-DD or none yet, and known topics", async () => {
    const { insights } = await real();
    for (const post of insights.filePosts()) {
      expect(post.title, post.slug).not.toBe("");
      expect(["video", "article", "research"], post.slug).toContain(post.type);
      expect(["published", "review", "draft"], post.slug).toContain(post.status);
      expect(post.date, post.slug).toMatch(/^(\d{4}-\d{2}-\d{2})?$/);
      for (const tag of post.tags) expect(TOPICS, post.slug).toContain(tag);
    }
  });

  it("each video that ships has a video id, and each transcript named is there to read", async () => {
    const { insights } = await real();
    for (const post of insights.filePosts()) {
      if (post.type === "video" && post.status === "published") expect(post.videoId, post.slug).toMatch(/^[A-Za-z0-9_-]{11}$/);
      if (post.transcript) expect(insights.transcriptText(post), post.slug).toBeTruthy();
    }
  });

  it("number their episodes without a repeat", async () => {
    const { insights } = await real();
    const episodes = insights.filePosts().flatMap((p) => (p.episode ? [p.episode] : []));
    expect(new Set(episodes).size).toBe(episodes.length);
  });
});
