import "../css";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Honeypot } from "@/components/lead/Honeypot";

describe("Honeypot", () => {
  it("renders the company_website field a bot fills", () => {
    const { container } = render(<Honeypot />);
    const input = container.querySelector('input[name="company_website"]');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("autocomplete", "off");
  });

  it("is hidden from assistive technology", () => {
    const { container } = render(<Honeypot />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("is out of the tab order", async () => {
    const { container } = render(
      <form>
        <input aria-label="before" />
        <Honeypot />
        <input aria-label="after" />
      </form>,
    );
    const trap = container.querySelector('input[name="company_website"]');
    expect(trap).toHaveAttribute("tabindex", "-1");
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByLabelText("before")).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText("after")).toHaveFocus();
  });

  it("is posted with its form, empty for a person", () => {
    const { container } = render(
      <form>
        <Honeypot />
      </form>,
    );
    const form = container.querySelector("form");
    expect(new FormData(form ?? undefined).get("company_website")).toBe("");
  });
});
