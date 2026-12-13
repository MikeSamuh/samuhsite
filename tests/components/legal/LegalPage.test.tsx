import "../css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LegalPage } from "@/components/legal/LegalPage";
import { DEFAULTS } from "@/lib/content/defaults";

const { labels, privacy, cookies } = DEFAULTS.legal;

describe("LegalPage", () => {
  it("renders the policy's title as the page's one h1, under the kicker", () => {
    render(<LegalPage policy={privacy} labels={labels} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(privacy.title);
    expect(screen.getByText(labels.kicker)).toBeInTheDocument();
    expect(screen.getByRole("article")).toBeInTheDocument();
  });

  it("says when the policy was last updated", () => {
    render(<LegalPage policy={privacy} labels={labels} />);
    expect(screen.getByText(`${labels.updated} ${privacy.updated}`)).toBeInTheDocument();
  });

  it("leaves the date out when there is none", () => {
    render(<LegalPage policy={{ ...privacy, updated: "" }} labels={labels} />);
    expect(screen.queryByText(new RegExp(labels.updated))).not.toBeInTheDocument();
  });

  it("renders the body's markdown: its first heading as an h2", () => {
    render(<LegalPage policy={privacy} labels={labels} />);
    const first = privacy.body.match(/^## (.+)$/m)?.[1] ?? "";
    expect(first).not.toBe("");
    expect(screen.getByRole("heading", { level: 2, name: first })).toBeInTheDocument();
  });

  it("has no cookie settings button on a policy without one", () => {
    render(<LegalPage policy={privacy} labels={labels} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("carries the button that opens the cookie settings on the cookie policy", () => {
    render(<LegalPage policy={cookies} labels={labels} />);
    const button = screen.getByRole("button", { name: cookies.settings });
    expect(button).toHaveAttribute("data-cookie-settings");
    expect(button).toHaveAttribute("type", "button");
  });
});
