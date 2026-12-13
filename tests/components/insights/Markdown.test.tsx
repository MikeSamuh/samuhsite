import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/insights/Markdown";
import { EMAIL_IN_TEXT, encodeEmail } from "@/lib/email-guard";
import { ROUTES } from "@/lib/site";

/** The link whose name is this address. The name comes from the two halves
 *  of the address around a piece no one sees or hears; the test library
 *  joins the halves with a space, where a browser does not. */
const named = (address: string) => (name: string) => name.replace(/\s/g, "") === address;

describe("Markdown", () => {
  it("renders ## as an h2 and ### as an h3", () => {
    render(<Markdown source={"## Big\n\n### Small"} />);
    expect(screen.getByRole("heading", { level: 2, name: "Big" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Small" })).toBeInTheDocument();
  });

  it("renders a block of text as one paragraph, its lines joined by a space", () => {
    const { container } = render(<Markdown source={"First line\nsecond line\n\nNext paragraph"} />);
    const ps = container.querySelectorAll("p");
    expect(ps).toHaveLength(2);
    expect(ps[0]).toHaveTextContent("First line second line");
    expect(ps[1]).toHaveTextContent("Next paragraph");
  });

  it("renders - lines as an unordered list", () => {
    render(<Markdown source={"- one\n- two\n- three"} />);
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("UL");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["one", "two", "three"]);
  });

  it("renders numbered lines as an ordered list, without the numbers", () => {
    render(<Markdown source={"1. one\n2. two\n10. ten"} />);
    expect(screen.getByRole("list").tagName).toBe("OL");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["one", "two", "ten"]);
  });

  it("treats a block that only starts like a list as a paragraph", () => {
    const { container } = render(<Markdown source={"- one\nnot an item"} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(container.querySelector("p")).toHaveTextContent("- one not an item");
  });

  it("renders **bold** and *italic*, in paragraphs and in list items", () => {
    const { container } = render(<Markdown source={"Plain **strong** and *soft* words\n\n- an **item**"} />);
    expect(container.querySelector("p strong")).toHaveTextContent("strong");
    expect(container.querySelector("p em")).toHaveTextContent("soft");
    expect(container.querySelector("p")).toHaveTextContent("Plain strong and soft words");
    expect(container.querySelector("li strong")).toHaveTextContent("item");
  });

  it("leaves anything else as text: no links, no HTML", () => {
    const { container } = render(<Markdown source={'[a link](https://example.com) and <b onclick="x()">html</b>'} />);
    expect(container.querySelector("a")).not.toBeInTheDocument();
    expect(container.querySelector("b")).not.toBeInTheDocument();
    expect(container.querySelector("p")).toHaveTextContent('[a link](https://example.com) and <b onclick="x()">html</b>');
  });

  it("drops a <Transcript /> tag", () => {
    const { container } = render(<Markdown source={'Before\n\n<Transcript file="x.md" />\n\nAfter'} />);
    expect(container).not.toHaveTextContent("Transcript");
    expect(container.querySelectorAll("p")).toHaveLength(2);
  });

  it("keeps a visible TODO(content) marked as one", () => {
    const { container } = render(<Markdown source={"TODO(content): the figure, from SAMUH"} />);
    const todo = container.querySelector("p.ins-todo");
    expect(todo).toHaveTextContent("TODO(content): the figure, from SAMUH");
  });

  it("hides a skipped heading and its section, up to the next heading", () => {
    render(<Markdown source={"## Keep\n\nShown one\n\n## Summary\n\nHidden text\n\n- hidden item\n\n## After\n\nShown two"} skip={["Summary"]} />);
    expect(screen.getByRole("heading", { name: "Keep" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Summary" })).not.toBeInTheDocument();
    expect(screen.queryByText("Hidden text")).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "After" })).toBeInTheDocument();
    expect(screen.getByText("Shown one")).toBeInTheDocument();
    expect(screen.getByText("Shown two")).toBeInTheDocument();
  });

  it("renders nothing for an empty source", () => {
    const { container } = render(<Markdown source={"\n\n   \n\n"} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows an address in the text through the guarded link, never as plain text or a mailto", () => {
    const { container } = render(<Markdown source={"Write to team@example.com. We answer **first.last@example.org** too."} />);
    expect(screen.getByRole("link", { name: named("team@example.com") })).toHaveAttribute("href", ROUTES.contact);
    expect(screen.getByRole("link", { name: named("first.last@example.org") }).closest("strong")).not.toBeNull();
    expect(container.innerHTML.match(new RegExp(EMAIL_IN_TEXT.source, "g"))).toBeNull();
    expect(container.innerHTML).not.toContain("mailto:");
    expect(container.querySelector("p")).toHaveTextContent(/^Write to team/);
  });

  it("shows an address that arrives as a code, as the policies do, the same way", () => {
    const { container } = render(<Markdown source={`To ask, email ${encodeEmail("team@example.com")}. We will answer.`} />);
    expect(screen.getByRole("link", { name: named("team@example.com") })).toBeInTheDocument();
    expect(container.textContent).not.toContain("e1:");
    expect(container.querySelector("p")).toHaveTextContent(/We will answer\.$/);
  });
});
