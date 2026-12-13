import { beforeEach, describe, expect, it, vi } from "vitest";
import { INSIGHTS_TAG, cleanHtml, deletePost, getStoredPost, listStoredPosts, savePost, slugify, toPost, type StoredPost } from "@/lib/admin/posts";
import { memoryStore, storeKeys } from "../../helpers/store";
import { STAFF, cache, resetAdmin } from "../../app/api/_admin";

vi.mock("next/cache", async () => (await import("../../app/api/_admin")).cacheModule());

beforeEach(() => resetAdmin());

describe("slugify", () => {
  it.each([
    ["Hello World", "hello-world"],
    ["  Spaces   and -- dashes  ", "spaces-and-dashes"],
    ["Café Déjà Vu", "cafe-deja-vu"],
    ["Don't say “can’t”", "dont-say-cant"],
    ["100% of teams, 2026!", "100-of-teams-2026"],
    ["---", ""],
    ["", ""],
  ])("turns %j into %j", (input, slug) => {
    expect(slugify(input)).toBe(slug);
  });

  it("stops at 80 characters", () => {
    expect(slugify("a".repeat(120))).toBe("a".repeat(80));
  });
});

describe("cleanHtml", () => {
  it("leaves the editor's own markup alone", () => {
    const html = '<h2>Title</h2><p>Words with <a href="https://example.com">a link</a> and <img src="/uploads/a.png" alt=""></p>';
    expect(cleanHtml(html)).toBe(html);
  });

  it("removes scripts and styles with what is in them", () => {
    expect(cleanHtml('<p>a</p><script>alert(1)</script><style>p{color:red}</style><p>b</p>')).toBe("<p>a</p><p>b</p>");
    expect(cleanHtml('<SCRIPT src="x.js">\n</SCRIPT><p>a</p>')).toBe("<p>a</p>");
  });

  it("removes inline handlers, however they are quoted", () => {
    expect(cleanHtml('<p onclick="x()">a</p>')).toBe("<p>a</p>");
    expect(cleanHtml("<img src=\"/a.png\" onerror='x()'>")).toBe('<img src="/a.png">');
    expect(cleanHtml("<p onmouseover=x()>a</p>")).toBe("<p>a</p>");
  });

  it("points a javascript: link or source at #", () => {
    expect(cleanHtml('<a href="javascript:alert(1)">a</a>')).toBe('<a href="#">a</a>');
    expect(cleanHtml("<a href=' JavaScript:alert(1)'>a</a>")).toBe("<a href='#'>a</a>");
    expect(cleanHtml('<img src="javascript:x">')).toBe('<img src="#">');
  });

  it("keeps a YouTube embed and drops any other iframe", () => {
    const youtube = '<iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>';
    const nocookie = '<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk"></iframe>';
    expect(cleanHtml(youtube)).toBe(youtube);
    expect(cleanHtml(nocookie)).toBe(nocookie);
    expect(cleanHtml('<iframe src="https://evil.example/embed/x"></iframe>')).not.toContain("<iframe");
    expect(cleanHtml('<iframe src="https://youtube.com.evil.example/embed/x"></iframe>')).not.toContain("<iframe");
    expect(cleanHtml('<iframe src="http://www.youtube.com/embed/abcdefghijk"></iframe>')).not.toContain("<iframe");
    expect(cleanHtml("<iframe></iframe>")).not.toContain("<iframe");
  });

  it("trims the result", () => {
    expect(cleanHtml("  <p>a</p>\n")).toBe("<p>a</p>");
  });
});

describe("savePost", () => {
  it("stores a cleaned post under post:<slug>, stamped with when and who, and revalidates Insights", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T08:00:00.000Z"));
    const post = await savePost(
      {
        title: "  A New Post ",
        type: "video",
        status: "published",
        date: "2026-10-21",
        author: " Staff ",
        summary: "A summary",
        tags: ["capacity", "not a topic", "rituals"],
        cover: "/uploads/cover.png",
        episode: 3.9,
        videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
        duration: "3:15",
        html: '<p onclick="x()">Body</p><script>bad()</script>',
        unknown: "dropped",
      },
      STAFF,
    );
    expect(post).toEqual({
      slug: "a-new-post",
      title: "A New Post",
      type: "video",
      status: "published",
      date: "2026-10-21",
      author: "Staff",
      summary: "A summary",
      tags: ["capacity", "rituals"],
      cover: "/uploads/cover.png",
      episode: 3,
      videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
      duration: "3:15",
      readTime: undefined,
      transcript: undefined,
      html: "<p>Body</p>",
      createdAt: "2026-10-21T08:00:00.000Z",
      updatedAt: "2026-10-21T08:00:00.000Z",
      updatedBy: STAFF,
    });
    expect(storeKeys()).toEqual(["post:a-new-post"]);
    expect(await getStoredPost("a-new-post")).toMatchObject({ slug: "a-new-post", title: "A New Post", updatedBy: STAFF });
    expect(cache.revalidateTag).toHaveBeenCalledWith(INSIGHTS_TAG);
    expect(cache.revalidatePath.mock.calls).toEqual([["/insights"], ["/insights/[slug]", "page"], ["/insights/a-new-post"]]);
  });

  it("falls back to article, draft, no date, no tags and no episode for anything it does not know", async () => {
    const post = await savePost({ title: "Plain", type: "research", status: "live", date: "21/10/2026", tags: "capacity", episode: -1 }, STAFF);
    expect(post).toMatchObject({ type: "article", status: "draft", date: "", tags: [], episode: undefined, author: "", summary: "", html: "" });
  });

  it("uses a given slug over the title, slugified, and the slug as the title when there is none", async () => {
    expect((await savePost({ slug: "My Slug", title: "Other" }, STAFF)).slug).toBe("my-slug");
    expect(await savePost({ slug: "only-slug" }, STAFF)).toMatchObject({ slug: "only-slug", title: "only-slug" });
  });

  it.each([[null], ["a string"], [{}], [{ title: "   " }], [{ title: "!!!" }], [{ title: 7 }]])("refuses %j: a post needs a title", async (input) => {
    await expect(savePost(input, STAFF)).rejects.toThrow("A post needs a title.");
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
  });

  it("keeps createdAt across saves and moves updatedAt and updatedBy", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T08:00:00.000Z"));
    await savePost({ title: "Post" }, STAFF);
    vi.setSystemTime(new Date("2026-10-22T09:00:00.000Z"));
    const again = await savePost({ title: "Post", summary: "edited" }, "second@example.com", "post");
    expect(again).toMatchObject({ createdAt: "2026-10-21T08:00:00.000Z", updatedAt: "2026-10-22T09:00:00.000Z", updatedBy: "second@example.com", summary: "edited" });
    expect(storeKeys()).toEqual(["post:post"]);
  });

  it("moves a post when its slug changes: the old key goes and both addresses revalidate", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T08:00:00.000Z"));
    await savePost({ title: "Old Name" }, STAFF);
    resetAdmin();
    vi.setSystemTime(new Date("2026-10-22T09:00:00.000Z"));
    const moved = await savePost({ slug: "new-name", title: "New Name" }, STAFF, "old-name");
    expect(storeKeys()).toEqual(["post:new-name"]);
    expect(moved.createdAt).toBe("2026-10-21T08:00:00.000Z");
    const paths = cache.revalidatePath.mock.calls.map((c) => c[0]);
    expect(paths).toContain("/insights/new-name");
    expect(paths).toContain("/insights/old-name");
  });

  it("stores a file post's first save as new when nothing is stored under the previous slug", async () => {
    const post = await savePost({ slug: "from-a-file", title: "From a file" }, STAFF, "from-a-file");
    expect(post.createdAt).toBe(post.updatedAt);
    expect(storeKeys()).toEqual(["post:from-a-file"]);
  });
});

describe("reading and deleting", () => {
  it("lists every stored post and nothing else in the store", async () => {
    await savePost({ title: "One" }, STAFF);
    await savePost({ title: "Two" }, STAFF);
    await memoryStore.set("job:one", { slug: "one" });
    expect((await listStoredPosts()).map((p) => p.slug).sort()).toEqual(["one", "two"]);
    expect(await getStoredPost("missing")).toBeNull();
  });

  it("deletes the stored copy and revalidates its page", async () => {
    await savePost({ title: "One" }, STAFF);
    resetAdmin();
    await deletePost("one");
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(INSIGHTS_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/insights/one");
  });
});

describe("toPost", () => {
  const stored: StoredPost = {
    slug: "s",
    title: "T",
    type: "video",
    status: "published",
    date: "2026-10-21",
    author: "A",
    summary: "S",
    tags: ["capacity"],
    html: "<p>Body</p>",
    createdAt: "c",
    updatedAt: "u",
    updatedBy: STAFF,
  };

  it("gives the page the stored fields, the HTML body, an empty markdown body, and no admin stamps", () => {
    const post = toPost(stored);
    expect(post).toMatchObject({ slug: "s", title: "T", type: "video", status: "published", date: "2026-10-21", author: "A", summary: "S", tags: ["capacity"], body: "", html: "<p>Body</p>" });
    expect(post).not.toHaveProperty("updatedBy");
    expect(post).not.toHaveProperty("createdAt");
    expect(post.videoId).toBeUndefined();
  });

  it.each([
    ["https://www.youtube.com/watch?v=abcdefghijk"],
    ["https://www.youtube.com/watch?feature=share&v=abcdefghijk"],
    ["https://youtu.be/abcdefghijk?t=3"],
    ["https://www.youtube.com/embed/abcdefghijk"],
  ])("reads the video id out of %s", (videoUrl) => {
    expect(toPost({ ...stored, videoUrl }).videoId).toBe("abcdefghijk");
  });

  it("has no video id for a link that is not YouTube's", () => {
    expect(toPost({ ...stored, videoUrl: "https://vimeo.com/123456" }).videoId).toBeUndefined();
  });
});
