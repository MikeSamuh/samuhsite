import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Email, EmailLinks } from "@/components/site/Email";
import { EMAIL_IN_TEXT, encodeEmail } from "@/lib/email-guard";
import { ROUTES } from "@/lib/site";

/** The link whose name is this address. The name comes from the two halves
 *  of the address around a piece no one sees or hears; the test library
 *  joins the halves with a space, where a browser does not. */
const named = (address: string) => (name: string) => name.replace(/\s/g, "") === address;

const ADDRESS = "team@example.com";
const shaped = (s: string) => s.match(new RegExp(EMAIL_IN_TEXT.source, "g")) ?? [];

describe("Email", () => {
  it("reads as the address to a visitor and to a screen reader", () => {
    render(<Email value={encodeEmail(ADDRESS)} />);
    const link = screen.getByRole("link", { name: named(ADDRESS) });
    expect(link).toBeInTheDocument();
    expect(link.querySelector("[hidden]")).not.toBeNull();
  });

  it("holds no address and no mailto in its markup before the visitor reaches for it", () => {
    const { container } = render(<Email value={encodeEmail(ADDRESS)} className="inline-link" />);
    expect(shaped(container.innerHTML)).toEqual([]);
    expect(container.innerHTML).not.toContain("mailto:");
    // nor in the text a harvester gets by dropping the tags
    expect(shaped(container.textContent ?? "")).toEqual([]);
    expect(screen.getByRole("link")).toHaveAttribute("href", ROUTES.contact);
    expect(screen.getByRole("link")).toHaveClass("inline-link");
  });

  it("becomes the mailto when a pointer comes over it", async () => {
    render(<Email value={encodeEmail(ADDRESS)} />);
    await userEvent.hover(screen.getByRole("link"));
    expect(screen.getByRole("link")).toHaveAttribute("href", `mailto:${ADDRESS}`);
  });

  it("becomes the mailto on keyboard focus, before Enter can follow it", async () => {
    render(<Email value={encodeEmail(ADDRESS)} />);
    await userEvent.tab();
    expect(screen.getByRole("link")).toHaveFocus();
    expect(screen.getByRole("link")).toHaveAttribute("href", `mailto:${ADDRESS}`);
  });

  it("becomes the mailto on a touch", () => {
    render(<Email value={encodeEmail(ADDRESS)} />);
    fireEvent.touchStart(screen.getByRole("link"));
    expect(screen.getByRole("link")).toHaveAttribute("href", `mailto:${ADDRESS}`);
  });

  it("does not follow the contact page on a click that came with no reach, and arms the link", () => {
    render(<Email value={encodeEmail(ADDRESS)} />);
    const link = screen.getByRole("link");
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    fireEvent(link, click);
    expect(click.defaultPrevented).toBe(true);
    expect(link).toHaveAttribute("href", `mailto:${ADDRESS}`);
  });

  it("lets a click through once the link is the mailto", async () => {
    render(<Email value={encodeEmail(ADDRESS)} />);
    const link = screen.getByRole("link");
    await userEvent.hover(link);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    // jsdom would try to navigate to the mailto: stop it after React has seen the event
    link.addEventListener("click", (e) => e.preventDefault(), { once: true });
    fireEvent(link, click);
    expect(link).toHaveAttribute("href", `mailto:${ADDRESS}`);
  });

  it("takes a plain address too, from a caller already in the browser", () => {
    const { container } = render(<Email value={ADDRESS} />);
    expect(screen.getByRole("link", { name: named(ADDRESS) })).toBeInTheDocument();
    expect(shaped(container.innerHTML)).toEqual([]);
  });

  it("renders nothing for a value that is not an address", () => {
    const { container } = render(<Email value="" />);
    expect(container).toBeEmptyDOMElement();
    render(<Email value="no-at-sign" />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("EmailLinks", () => {
  const html = `<a href="${ROUTES.contact}" data-email="${encodeEmail(ADDRESS)}">Write to us</a><a href="/about">About</a>`;

  it("puts the address back on a guarded link when the visitor reaches for it", async () => {
    render(<><div dangerouslySetInnerHTML={{ __html: html }} /><EmailLinks /></>);
    const link = screen.getByRole("link", { name: "Write to us" });
    expect(link).toHaveAttribute("href", ROUTES.contact);
    await userEvent.hover(link);
    expect(link).toHaveAttribute("href", `mailto:${ADDRESS}`);
    expect(link).not.toHaveAttribute("data-email");
  });

  it("puts it back on keyboard focus, and leaves other links alone", async () => {
    render(<><div dangerouslySetInnerHTML={{ __html: html }} /><EmailLinks /></>);
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Write to us" })).toHaveAttribute("href", `mailto:${ADDRESS}`);
    await userEvent.hover(screen.getByRole("link", { name: "About" }));
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
  });

  it("stops listening when it is gone", async () => {
    const { rerender } = render(<><div dangerouslySetInnerHTML={{ __html: html }} /><EmailLinks /></>);
    rerender(<><div dangerouslySetInnerHTML={{ __html: html }} /></>);
    await userEvent.hover(screen.getByRole("link", { name: "Write to us" }));
    expect(screen.getByRole("link", { name: "Write to us" })).toHaveAttribute("href", ROUTES.contact);
  });
});
