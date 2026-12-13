import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Copy } from "@/components/admin/Copy";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...window.navigator, clipboard: { writeText } });
});

const click = async (el: HTMLElement) => {
  await act(async () => {
    fireEvent.click(el);
  });
};

describe("Copy", () => {
  it("is a button that says what it copies", () => {
    render(<Copy text="var(--accent)" />);
    const button = screen.getByRole("button", { name: "Copy var(--accent)" });
    expect(button).toHaveAttribute("title", "Copy var(--accent)");
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveTextContent("var(--accent)");
  });

  it("names itself by the label when it has one, and shows its children in place of the text", () => {
    render(<Copy text="var(--accent)" label="the pink" className="swatch"><span>Pink</span></Copy>);
    const button = screen.getByRole("button", { name: "Copy the pink" });
    expect(button).toHaveTextContent("Pink");
    expect(button).not.toHaveTextContent("var(--accent)");
    expect(button).toHaveClass("adm-copy", "swatch");
  });

  it("puts the text on the clipboard and says so", async () => {
    render(<Copy text="var(--accent)" label="the pink" />);
    const button = screen.getByRole("button");
    expect(button.querySelector(".adm-copy-tag")).toHaveTextContent("Copy");
    expect(button).not.toHaveAttribute("data-copied");
    await click(button);
    expect(writeText).toHaveBeenCalledWith("var(--accent)");
    expect(button.querySelector(".adm-copy-tag")).toHaveTextContent("Copied");
    expect(button.querySelector(".adm-copy-tag")).toHaveAttribute("aria-live", "polite");
    expect(button).toHaveAttribute("data-copied", "true");
  });

  it("goes back to Copy after a moment", async () => {
    vi.useFakeTimers();
    render(<Copy text="var(--accent)" />);
    const button = screen.getByRole("button");
    await click(button);
    expect(button.querySelector(".adm-copy-tag")).toHaveTextContent("Copied");
    act(() => { vi.advanceTimersByTime(1399); });
    expect(button.querySelector(".adm-copy-tag")).toHaveTextContent("Copied");
    act(() => { vi.advanceTimersByTime(1); });
    expect(button.querySelector(".adm-copy-tag")).toHaveTextContent("Copy");
    expect(button).not.toHaveAttribute("data-copied");
  });

  it("falls back to the old copy command where the clipboard is refused, and leaves nothing behind", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    let copied = "";
    // jsdom has no execCommand
    const execCommand = vi.fn(() => {
      copied = document.querySelector("textarea")?.value ?? "";
      return true;
    });
    Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });
    try {
      render(<Copy text="var(--accent)" />);
      const button = screen.getByRole("button");
      await click(button);
      expect(execCommand).toHaveBeenCalledWith("copy");
      expect(copied).toBe("var(--accent)");
      expect(document.querySelector("textarea")).not.toBeInTheDocument();
      expect(button.querySelector(".adm-copy-tag")).toHaveTextContent("Copied");
    } finally {
      Reflect.deleteProperty(document, "execCommand");
    }
  });
});
