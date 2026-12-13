import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { CardData } from "@/components/insights/InsightCard";
import { InsightsFeed } from "@/components/insights/InsightsFeed";
import { DEFAULTS } from "@/lib/content/defaults";
import { TOPICS } from "@/lib/insights-shared";

const { feed, post } = DEFAULTS.insights;

const card = (slug: string, type: CardData["type"], tags: CardData["tags"]): CardData => ({ slug, title: `Title ${slug}`, type, date: "2026-11-05", summary: `Summary ${slug}`, tags });

const posts: CardData[] = [
  card("a1", "article", ["capacity"]),
  card("v1", "video", ["capacity", "rituals"]),
  card("a2", "article", ["rituals"]),
  card("v2", "video", []),
];

const titles = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const count = () => document.querySelector(".ins-count")?.textContent;
const chip = (name: string) => screen.getByRole("button", { name });

const view = () => render(<InsightsFeed posts={posts} feed={feed} post={post} head={<h2>The feed</h2>} />);

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("InsightsFeed", () => {
  it("shows every post at first, under the head it is given, with the count", () => {
    view();
    expect(screen.getByRole("heading", { level: 2, name: "The feed" })).toBeInTheDocument();
    expect(titles()).toEqual(posts.map((p) => p.title));
    expect(count()).toBe(`${posts.length} of ${posts.length}`);
  });

  it("offers the kinds and the topics as toggle buttons in a labelled group", () => {
    view();
    const group = screen.getByRole("group", { name: "Filter the feed" });
    const names = within(group).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual([feed.all, feed.video, feed.articles, ...TOPICS]);
    expect(chip(feed.all)).toHaveAttribute("aria-pressed", "true");
    expect(chip(feed.video)).toHaveAttribute("aria-pressed", "false");
    for (const t of TOPICS) expect(chip(t)).toHaveAttribute("aria-pressed", "false");
    expect(group).toHaveTextContent(feed.topic);
  });

  it("filters by kind", async () => {
    view();
    await userEvent.click(chip(feed.video));
    expect(titles()).toEqual(["Title v1", "Title v2"]);
    expect(count()).toBe(`2 of ${posts.length}`);
    expect(chip(feed.video)).toHaveAttribute("aria-pressed", "true");
    expect(chip(feed.all)).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(chip(feed.articles));
    expect(titles()).toEqual(["Title a1", "Title a2"]);

    await userEvent.click(chip(feed.all));
    expect(titles()).toHaveLength(posts.length);
  });

  it("filters by topic, and a second click on the topic takes it off", async () => {
    view();
    await userEvent.click(chip("rituals"));
    expect(titles()).toEqual(["Title v1", "Title a2"]);
    expect(chip("rituals")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(chip("rituals"));
    expect(titles()).toHaveLength(posts.length);
    expect(chip("rituals")).toHaveAttribute("aria-pressed", "false");
  });

  it("holds one topic at a time", async () => {
    view();
    await userEvent.click(chip("rituals"));
    await userEvent.click(chip("capacity"));
    expect(chip("rituals")).toHaveAttribute("aria-pressed", "false");
    expect(titles()).toEqual(["Title a1", "Title v1"]);
  });

  it("combines the kind and the topic", async () => {
    view();
    await userEvent.click(chip(feed.video));
    await userEvent.click(chip("rituals"));
    expect(titles()).toEqual(["Title v1"]);
    expect(count()).toBe(`1 of ${posts.length}`);
  });

  it("says so when the mix has nothing, and announces the count politely", async () => {
    view();
    await userEvent.click(chip("measurement"));
    expect(titles()).toEqual([]);
    expect(screen.getByText(feed.empty)).toBeInTheDocument();
    expect(count()).toBe(`0 of ${posts.length}`);
    expect(document.querySelector(".ins-count")).toHaveAttribute("aria-live", "polite");
  });

  it("does not show the empty line while there are posts", () => {
    view();
    expect(screen.queryByText(feed.empty)).not.toBeInTheDocument();
  });

  it("opens on videos from #videos and on articles from #articles", () => {
    window.history.replaceState(null, "", "/insights#videos");
    const { unmount } = view();
    expect(chip(feed.video)).toHaveAttribute("aria-pressed", "true");
    expect(titles()).toEqual(["Title v1", "Title v2"]);
    unmount();

    window.history.replaceState(null, "", "/insights#articles");
    view();
    expect(chip(feed.articles)).toHaveAttribute("aria-pressed", "true");
    expect(titles()).toEqual(["Title a1", "Title a2"]);
  });

  it("follows the hash when it changes on the page", () => {
    view();
    expect(titles()).toHaveLength(posts.length);
    window.history.replaceState(null, "", "/insights#videos");
    act(() => { window.dispatchEvent(new Event("hashchange")); });
    expect(titles()).toEqual(["Title v1", "Title v2"]);
  });

  it("keeps the page on one URL when a filter is pressed", async () => {
    view();
    const before = window.location.href;
    await userEvent.click(chip(feed.video));
    await userEvent.click(chip("capacity"));
    expect(window.location.href).toBe(before);
  });
});
