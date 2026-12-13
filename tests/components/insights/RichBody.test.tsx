import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RichBody } from "@/components/insights/RichBody";

const ID = "dQw4w9WgXcQ";
const embed = (id: string, title?: string) =>
  `<div data-youtube-video=""><iframe src="https://www.youtube-nocookie.com/embed/${id}?modestbranding=1"${title ? ` title="${title}"` : ""} width="760" height="428"></iframe></div>`;

describe("RichBody", () => {
  it("sets the editor's HTML as it came when there is no video", () => {
    const { container } = render(<RichBody html={"<h2>Head</h2><p>Some <strong>words</strong></p>"} />);
    expect(container.querySelectorAll(".ins-rich")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "Head" })).toBeInTheDocument();
    expect(container.querySelector("strong")).toHaveTextContent("words");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("swaps an embed for the site's own player, which loads nothing until play", async () => {
    const { container } = render(<RichBody html={`<p>Before</p>${embed(ID, "The talk")}<p>After</p>`} />);
    expect(container.querySelector("iframe")).not.toBeInTheDocument();
    const play = screen.getByRole("button", { name: "Play video: The talk" });
    expect(container.querySelector("img")).toHaveAttribute("src", `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);

    expect(Array.from(container.children).map((el) => (el.tagName === "BUTTON" ? "video" : el.textContent))).toEqual(["Before", "video", "After"]);

    await userEvent.click(play);
    expect(container.querySelector("iframe")).toHaveAttribute("src", `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0`);
  });

  it("names a video without a title Video", () => {
    render(<RichBody html={embed(ID)} />);
    expect(screen.getByRole("button", { name: "Play video: Video" })).toBeInTheDocument();
  });

  it("swaps every embed in a post", () => {
    render(<RichBody html={`${embed(ID, "One")}<p>Between</p>${embed("abcdefghijk", "Two")}`} />);
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Play video: One", "Play video: Two"]);
    expect(screen.getByText("Between")).toBeInTheDocument();
  });

  it("drops an embed whose video id it cannot read, and keeps the rest", () => {
    const { container } = render(<RichBody html={`<p>Before</p><div data-youtube-video=""><iframe src="https://example.com/x"></iframe></div><p>After</p>`} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.querySelector("iframe")).not.toBeInTheDocument();
    expect(screen.getByText("Before")).toBeInTheDocument();
    expect(screen.getByText("After")).toBeInTheDocument();
  });

  it("renders nothing for an empty body", () => {
    const { container } = render(<RichBody html="" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("keeps an email address in the editor's HTML out of a harvester's reach, and gives the mail link back on a reach", async () => {
    const { container } = render(<RichBody html={'<p>Write to team@example.com or <a href="mailto:jobs@example.com">the hiring team</a>.</p>'} />);
    expect(container.innerHTML).not.toContain("mailto:");
    expect(container.innerHTML.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/g)).toBeNull();
    // what a visitor reads: the text without the piece no one sees
    container.querySelectorAll("[hidden]").forEach((el) => el.remove());
    expect(container.querySelector("p")).toHaveTextContent("Write to team@example.com or the hiring team.");
    const link = screen.getByRole("link", { name: "the hiring team" });
    expect(link).toHaveAttribute("href", "/contact");
    await userEvent.hover(link);
    expect(link).toHaveAttribute("href", "mailto:jobs@example.com");
  });
});
