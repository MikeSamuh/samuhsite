import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InsightCard, toCard, type CardData } from "@/components/insights/InsightCard";
import { DEFAULTS } from "@/lib/content/defaults";
import { formatDate, type Post } from "@/lib/insights-shared";

const w = DEFAULTS.insights.post;

const article: CardData = {
  slug: "how-teams-work",
  title: "How teams work",
  type: "article",
  date: "2026-11-05",
  summary: "A short stand-first.",
  tags: ["rituals", "capacity"],
  readTime: "4 min",
};

const video: CardData = {
  slug: "episode-three",
  title: "Episode three",
  type: "video",
  date: "2026-10-01",
  summary: "A talk.",
  tags: [],
  cover: "/covers/three.jpg",
  episode: 3,
  duration: "3:15",
};

describe("InsightCard", () => {
  it("is one link to the post, with its title as a heading and its summary", () => {
    render(<InsightCard post={article} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", `/insights/${article.slug}`);
    expect(screen.getByRole("heading", { level: 3, name: article.title })).toBeInTheDocument();
    expect(link).toHaveTextContent(article.summary);
    expect(screen.getByRole("article")).toBeInTheDocument();
  });

  it("tags an article with its kind and its first topic, and gives the date and the read time", () => {
    const { container } = render(<InsightCard post={article} />);
    expect(container.querySelector(".card-tag")).toHaveTextContent(`${w.article} · ${article.tags[0]}`);
    expect(container.querySelector(".ins-card-meta")).toHaveTextContent(`${formatDate(article.date)} · ${article.readTime} ${w.read}`);
  });

  it("shows the kind word in place of a missing cover", () => {
    const { container } = render(<InsightCard post={article} />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector(".ins-card-word")).toHaveTextContent(w.article);
    expect(container.querySelector(".ins-card-play")).not.toBeInTheDocument();
  });

  it("tags a video with its episode, shows its cover and a play mark, and gives the watch time", () => {
    const { container } = render(<InsightCard post={video} />);
    expect(container.querySelector(".card-tag")).toHaveTextContent(`${w.video} · ${w.episode} ${video.episode}`);
    expect(container.querySelector("img")).toHaveAttribute("src", video.cover);
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    expect(container.querySelector(".ins-card-play")).toBeInTheDocument();
    expect(container.querySelector(".ins-card-meta")).toHaveTextContent(`${formatDate(video.date)} · ${video.duration} ${w.watch}`);
  });

  it("gives the date alone when the post has no length", () => {
    const { container } = render(<InsightCard post={{ ...article, readTime: undefined }} />);
    expect(container.querySelector(".ins-card-meta")?.textContent).toBe(formatDate(article.date));
  });

  it("names research as research", () => {
    const { container } = render(<InsightCard post={{ ...article, type: "research", tags: [] }} />);
    expect(container.querySelector(".card-tag")?.textContent).toBe(w.research);
  });

  it("uses the admin's kind words", () => {
    const { container } = render(<InsightCard post={video} words={{ ...w, video: "Film", episode: "Part", watch: "to watch" }} />);
    expect(container.querySelector(".card-tag")).toHaveTextContent(`Film · Part ${video.episode}`);
    expect(container.querySelector(".ins-card-meta")).toHaveTextContent(`${video.duration} to watch`);
  });
});

describe("toCard", () => {
  it("keeps the part of a post the index needs and leaves the body behind", () => {
    const post: Post = {
      ...video,
      status: "published",
      author: "Someone",
      body: "The whole body",
      html: "<p>The whole body</p>",
      videoUrl: "https://example.com/v",
      transcript: "t.md",
    };
    expect(toCard(post)).toEqual(video);
    expect(Object.keys(toCard(post)).sort()).toEqual(["cover", "date", "duration", "episode", "readTime", "slug", "summary", "tags", "title", "type"]);
  });
});
