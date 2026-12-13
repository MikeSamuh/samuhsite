import "../css";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Field } from "@/components/lead/Field";
import { GlobalWordsProvider } from "@/components/site/GlobalWords";
import { DEFAULTS } from "@/lib/content/defaults";

const f = DEFAULTS.global.forms;

describe("Field", () => {
  it("renders a text input under its label", () => {
    render(<Field label="Name" name="name" required />);
    const input = screen.getByLabelText("Name");
    expect(input.tagName).toBe("INPUT");
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("name", "name");
    expect(input).toBeRequired();
  });

  it("passes native props through, the type included", () => {
    render(<Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@company.com" required />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("autocomplete", "email");
    expect(input).toHaveAttribute("placeholder", "you@company.com");
  });

  it("marks a field that is not required as optional, in the admin's word", () => {
    render(<Field label="Role" name="role" />);
    expect(screen.getByText(f.optional)).toBeInTheDocument();
    expect(screen.getByLabelText(`Role ${f.optional}`)).toBeInTheDocument();
  });

  it("does not mark a required field as optional", () => {
    render(<Field label="Name" name="name" required />);
    expect(screen.queryByText(f.optional)).not.toBeInTheDocument();
  });

  it("takes the optional word from the provider", () => {
    render(
      <GlobalWordsProvider value={{ ...DEFAULTS.global, forms: { ...f, optional: "(if you like)" } }}>
        <Field label="Role" name="role" />
      </GlobalWordsProvider>,
    );
    expect(screen.getByText("(if you like)")).toBeInTheDocument();
  });

  it("is valid without an error: no alert, no aria-invalid", () => {
    render(<Field label="Name" name="name" required />);
    const input = screen.getByLabelText("Name");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an error as an alert and ties it to the control", () => {
    render(<Field label="Name" name="name" required error={f.nameRequired} />);
    const input = screen.getByLabelText("Name");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(f.nameRequired);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", alert.id);
    expect(input).toHaveAccessibleDescription(f.nameRequired);
  });

  it("renders a textarea, five rows unless told otherwise", () => {
    const { rerender } = render(<Field as="textarea" label="Message" name="message" required />);
    expect(screen.getByLabelText("Message").tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText("Message")).toHaveAttribute("rows", "5");
    rerender(<Field as="textarea" label="Message" name="message" required rows={3} />);
    expect(screen.getByLabelText("Message")).toHaveAttribute("rows", "3");
  });

  it("renders a select with its options, and no stray attributes on it", () => {
    const options = [
      { value: "", label: "Choose" },
      { value: "1-10", label: "1 to 10" },
    ];
    render(<Field as="select" label="Team size" name="teamSize" options={options} required defaultValue="" />);
    const select = screen.getByRole("combobox", { name: "Team size" });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Choose", "1 to 10"]);
    expect(screen.getByRole("option", { name: "1 to 10" })).toHaveValue("1-10");
    expect(select).not.toHaveAttribute("options");
    expect(select).not.toHaveAttribute("label");
    expect(select).not.toHaveAttribute("as");
  });

  it("reports what is typed", async () => {
    const onChange = vi.fn();
    render(<Field label="Name" name="name" required onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(screen.getByLabelText("Name")).toHaveValue("Ada");
  });

  it("gives two fields different ids", () => {
    render(
      <>
        <Field label="One" name="one" required />
        <Field label="Two" name="two" required />
      </>,
    );
    expect(screen.getByLabelText("One").id).not.toBe(screen.getByLabelText("Two").id);
  });
});
