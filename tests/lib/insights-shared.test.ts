import { describe, expect, it } from "vitest";
import { TOPICS, formatDate, timeLabel, type Post } from "@/lib/insights-shared";

const post = (over: Partial<Post> = {}): Post => ({
  slug: "a-post",
  title: "A post",
  type: "article",
  status: "published",
  date: "2025-05-26",
  author: "Rahul Varma",
  summary: "",
  tags: [],
  body: "",
  ...over,
});

describe("TOPICS", () => {
  it("names each topic once", () => {
    expect(TOPICS.length).toBeGreaterThan(0);
    expect(new Set(TOPICS).size).toBe(TOPICS.length);
  });
});

describe("formatDate", () => {
  it("is empty for a post with no date", () => {
    expect(formatDate("")).toBe("");
  });

  it("reads YYYY-MM-DD as day, month in full, year", () => {
    expect(formatDate("2023-05-19")).toBe("19 May 2023");
    expect(formatDate("2024-10-01")).toBe("1 October 2024");
  });

  it("does not slip a day at either end of the year, whatever the machine's time zone", () => {
    expect(formatDate("2025-01-01")).toBe("1 January 2025");
    expect(formatDate("2025-12-31")).toBe("31 December 2025");
  });
});

describe("timeLabel", () => {
  it("gives a video its length, then watch", () => {
    expect(timeLabel(post({ type: "video", duration: "2:36", readTime: "3 min" }))).toBe("2:36 watch");
  });

  it("gives an article its reading time, then read", () => {
    expect(timeLabel(post({ readTime: "3 min" }))).toBe("3 min read");
  });

  it("falls back to the reading time for a video with no length", () => {
    expect(timeLabel(post({ type: "video", readTime: "3 min" }))).toBe("3 min read");
  });

  it("ignores a length on a post that is not a video", () => {
    expect(timeLabel(post({ duration: "2:36" }))).toBe("");
    expect(timeLabel(post({ type: "research", duration: "2:36", readTime: "12 min" }))).toBe("12 min read");
  });

  it("is empty when the post has neither", () => {
    expect(timeLabel(post())).toBe("");
    expect(timeLabel(post({ type: "video" }))).toBe("");
  });

  it("uses the admin's two words, and no trailing space when a word is empty", () => {
    const words = { read: "to read", watch: "to watch" };
    expect(timeLabel(post({ readTime: "3 min" }), words)).toBe("3 min to read");
    expect(timeLabel(post({ type: "video", duration: "2:36" }), words)).toBe("2:36 to watch");
    expect(timeLabel(post({ type: "video", duration: "2:36" }), { read: "", watch: "" })).toBe("2:36");
    expect(timeLabel(post({ readTime: "3 min" }), { read: "", watch: "" })).toBe("3 min");
  });
});
