import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminNav } from "@/components/admin/AdminNav";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { nav } from "../../setup/dom";

const TABS = [
  ["Content", `${ADMIN_BASE}/content`],
  ["Blog", `${ADMIN_BASE}/blog`],
  ["Careers", `${ADMIN_BASE}/careers`],
  ["Landing pages", `${ADMIN_BASE}/landing`],
  ["Brand", `${ADMIN_BASE}/brand`],
  ["Analytics", `${ADMIN_BASE}/analytics`],
];

const current = () => within(screen.getByRole("navigation", { name: "Admin sections" })).getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page").map((a) => a.textContent);

describe("AdminNav", () => {
  it("links to each section of the admin, in a labelled nav", () => {
    render(<AdminNav email="ada@samuh.org" />);
    const links = within(screen.getByRole("navigation", { name: "Admin sections" })).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual(TABS);
  });

  it("marks no section as current off the sections", () => {
    nav.pathname = ADMIN_BASE;
    render(<AdminNav email="ada@samuh.org" />);
    expect(current()).toEqual([]);
  });

  it("marks the section the editor is in as the current page", () => {
    nav.pathname = `${ADMIN_BASE}/blog`;
    render(<AdminNav email="ada@samuh.org" />);
    expect(current()).toEqual(["Blog"]);
  });

  it("keeps the section current on a page under it", () => {
    nav.pathname = `${ADMIN_BASE}/careers/head-of-research`;
    render(<AdminNav email="ada@samuh.org" />);
    expect(current()).toEqual(["Careers"]);
  });

  it("does not take a longer name for a section: /content-old is not Content", () => {
    nav.pathname = `${ADMIN_BASE}/content-old`;
    render(<AdminNav email="ada@samuh.org" />);
    expect(current()).toEqual([]);
  });

  it("shows who is signed in", () => {
    render(<AdminNav email="ada@samuh.org" />);
    expect(screen.getByText("ada@samuh.org")).toHaveAttribute("title", "ada@samuh.org");
  });

  it("signs out with a POST to the logout route", () => {
    render(<AdminNav email="ada@samuh.org" />);
    const button = screen.getByRole("button", { name: "Sign out" });
    expect(button).toHaveAttribute("type", "submit");
    const form = button.closest("form");
    expect(form).toHaveAttribute("action", `${ADMIN_API}/logout`);
    expect(form).toHaveAttribute("method", "post");
  });

  it("opens the site in a new tab", () => {
    render(<AdminNav email="ada@samuh.org" />);
    const site = screen.getByRole("link", { name: /View site/ });
    expect(site).toHaveAttribute("href", "/");
    expect(site).toHaveAttribute("target", "_blank");
    expect(site).toHaveAttribute("rel", "noopener noreferrer");
  });
});
