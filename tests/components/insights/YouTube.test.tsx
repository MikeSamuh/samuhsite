import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { YouTube } from "@/components/insights/YouTube";

const ID = "dQw4w9WgXcQ";

describe("YouTube", () => {
  it("starts as a still: a play button named for the video, and no iframe", () => {
    const { container } = render(<YouTube id={ID} title="How teams work" cover="/cover.jpg" />);
    expect(screen.getByRole("button", { name: "Play video: How teams work" })).toBeInTheDocument();
    expect(container.querySelector("iframe")).not.toBeInTheDocument();
    expect(container.querySelector("img")).toHaveAttribute("src", "/cover.jpg");
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("renders the button without a still when there is no cover", () => {
    const { container } = render(<YouTube id={ID} title="How teams work" />);
    expect(screen.getByRole("button", { name: "Play video: How teams work" })).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  it("loads the player on a click, from youtube-nocookie, playing", async () => {
    const { container } = render(<YouTube id={ID} title="How teams work" cover="/cover.jpg" />);
    await userEvent.click(screen.getByRole("button"));
    const frame = container.querySelector("iframe");
    expect(frame).toHaveAttribute("src", `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0`);
    expect(frame).toHaveAttribute("title", "How teams work");
    expect(frame).toHaveAttribute("allowfullscreen");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("loads the player from the keyboard", async () => {
    const user = userEvent.setup();
    const { container } = render(<YouTube id={ID} title="How teams work" />);
    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(container.querySelector("iframe")).toBeInTheDocument();
  });
});
