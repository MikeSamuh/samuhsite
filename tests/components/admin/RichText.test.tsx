import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { IMAGE_ACCEPT } from "@/components/admin/ImageField";
import { RichText } from "@/components/admin/RichText";
import { ADMIN_API } from "@/lib/admin/paths";
import { json, stubFetch } from "../helpers";

// The real Tiptap editor, which jsdom can mount and drive through its
// toolbar. What jsdom cannot do is lay text out, so nothing here types
// into the document or places a caret by clicking: the commands act on
// the first block, where the editor's selection starts.

// jsdom's Range has no geometry, and ProseMirror asks for it when a
// command scrolls the selection into view.
beforeAll(() => {
  const none = { length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] } as unknown as DOMRectList;
  if (!("getClientRects" in Range.prototype)) Object.defineProperty(Range.prototype, "getClientRects", { value: () => none, configurable: true });
  if (!("getBoundingClientRect" in Range.prototype)) Object.defineProperty(Range.prototype, "getBoundingClientRect", { value: () => new DOMRect(0, 0, 0, 0), configurable: true });
});

/** the editor once Tiptap has made it (the first render is a placeholder) */
// The editor is held over real state, as PostEditor and JobEditor hold it:
// the toolbar redraws when its parent does.
function Held({ start, onChange }: { start: string; onChange: (html: string) => void }) {
  const [value, setValue] = useState(start);
  return <RichText value={value} onChange={(html) => { setValue(html); onChange(html); }} />;
}

async function mount(value: string, onChange = vi.fn<(html: string) => void>()) {
  const view = render(<Held start={value} onChange={onChange} />);
  const toolbar = await screen.findByRole("toolbar", { name: "Formatting" });
  const tool = (name: string) => within(toolbar).getByRole("button", { name });
  const doc = () => view.container.querySelector(".tiptap") as HTMLElement;
  const last = () => onChange.mock.calls.at(-1)?.[0] ?? "";
  return { ...view, onChange, toolbar, tool, doc, last };
}

describe("RichText", () => {
  it("shows the toolbar and the words it was given, in an editable document", async () => {
    const { doc } = await mount("<p>Hello</p>");
    expect(screen.queryByText("Loading the editor…")).not.toBeInTheDocument();
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(doc()).toHaveAttribute("contenteditable", "true");
  });

  it("offers the blocks, the marks, the lists, the embeds and undo", async () => {
    const { toolbar } = await mount("<p>Hello</p>");
    expect(within(toolbar).getAllByRole("button").map((b) => b.textContent)).toEqual(["H2", "H3", "Text", "B", "I", "Link", "• List", "1. List", "Quote", "Rule", "▶ YouTube", "Image", "Undo", "Redo"]);
  });

  it("does not report a change just for opening", async () => {
    const { onChange } = await mount("<p>Hello</p>");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("marks the tool for the block the caret is in as pressed", async () => {
    const { tool } = await mount("<h2>Head</h2><p>Body</p>");
    expect(tool("H2")).toHaveAttribute("aria-pressed", "true");
    expect(tool("Text")).toHaveAttribute("aria-pressed", "false");
    expect(tool("H3")).toHaveAttribute("aria-pressed", "false");
  });

  it("turns a paragraph into a heading and back, reporting the HTML each time", async () => {
    const { tool, last } = await mount("<p>Hello</p>");
    fireEvent.click(tool("H2"));
    await waitFor(() => expect(last()).toContain("<h2>Hello</h2>"));
    expect(tool("H2")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(tool("H3"));
    await waitFor(() => expect(last()).toContain("<h3>Hello</h3>"));
    fireEvent.click(tool("Text"));
    await waitFor(() => expect(last()).toContain("<p>Hello</p>"));
    expect(last()).not.toContain("<h3>");
    expect(tool("Text")).toHaveAttribute("aria-pressed", "true");
  });

  it("makes lists and a quote of the block", async () => {
    const { tool, last } = await mount("<p>Hello</p>");
    fireEvent.click(tool("• List"));
    await waitFor(() => expect(last()).toContain("<ul>"));
    expect(last()).toContain("Hello");
    fireEvent.click(tool("1. List"));
    await waitFor(() => expect(last()).toContain("<ol>"));
    fireEvent.click(tool("1. List"));
    await waitFor(() => expect(last()).not.toContain("<ol>"));
    expect(last()).toContain("<p>Hello</p>");
    fireEvent.click(tool("Quote"));
    await waitFor(() => expect(last()).toContain("<blockquote><p>Hello</p></blockquote>"));
  });

  it("adds a rule", async () => {
    const { tool, last } = await mount("<p>Hello</p>");
    fireEvent.click(tool("Rule"));
    await waitFor(() => expect(last()).toContain("<hr>"));
  });

  it("undoes and redoes, and offers neither when there is nothing to", async () => {
    const { tool, last } = await mount("<p>Hello</p>");
    expect(tool("Undo")).toBeDisabled();
    expect(tool("Redo")).toBeDisabled();
    fireEvent.click(tool("H2"));
    await waitFor(() => expect(tool("Undo")).toBeEnabled());
    fireEvent.click(tool("Undo"));
    await waitFor(() => expect(last()).not.toContain("<h2>"));
    expect(last()).toContain("<p>Hello</p>");
    await waitFor(() => expect(tool("Redo")).toBeEnabled());
    fireEvent.click(tool("Redo"));
    await waitFor(() => expect(last()).toContain("<h2>Hello</h2>"));
  });

  it("opens a box for a YouTube link, and closes it on Cancel without a change", async () => {
    const { tool, onChange } = await mount("<p>Hello</p>");
    expect(tool("▶ YouTube")).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(tool("▶ YouTube"));
    expect(tool("▶ YouTube")).toHaveAttribute("aria-expanded", "true");
    const box = screen.getByPlaceholderText("https://www.youtube.com/watch?v=…");
    expect(box).toHaveAttribute("type", "url");
    expect(box).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByPlaceholderText("https://www.youtube.com/watch?v=…")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("embeds the video from youtube-nocookie, in the block the site's player looks for", async () => {
    const { tool, last } = await mount("<p>Hello</p>");
    await userEvent.click(tool("▶ YouTube"));
    await userEvent.type(screen.getByPlaceholderText("https://www.youtube.com/watch?v=…"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await userEvent.click(screen.getByRole("button", { name: "Embed" }));
    await waitFor(() => expect(last()).toContain("data-youtube-video"));
    expect(last()).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(screen.queryByRole("button", { name: "Embed" })).not.toBeInTheDocument();
  });

  it("embeds nothing for an empty link", async () => {
    const { tool, onChange } = await mount("<p>Hello</p>");
    await userEvent.click(tool("▶ YouTube"));
    fireEvent.submit(screen.getByRole("button", { name: "Embed" }).closest("form") as HTMLFormElement);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Embed" })).not.toBeInTheDocument();
  });

  it("asks where a link goes, starting from https://, and does nothing on Cancel", async () => {
    const prompt = vi.spyOn(window, "prompt").mockReturnValue(null);
    const { tool, onChange } = await mount("<p>Hello</p>");
    fireEvent.click(tool("Link"));
    expect(prompt).toHaveBeenCalledWith("Link to", "https://");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("uploads a chosen image to the insights folder and places it, named for its file", async () => {
    const fetchMock = stubFetch(() => json({ url: "https://blob.example/insights/team-photo.png" }));
    const { container, last } = await mount("<p>Hello</p>");
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toHaveAttribute("accept", IMAGE_ACCEPT);
    expect(input).toHaveAttribute("hidden");
    fireEvent.change(input, { target: { files: [new File(["x"], "team-photo.png", { type: "image/png" })] } });
    await waitFor(() => expect(last()).toContain('src="https://blob.example/insights/team-photo.png"'));
    expect(last()).toContain('alt="team-photo"');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${ADMIN_API}/upload`);
    expect((init?.body as FormData).get("folder")).toBe("insights");
  });

  it("says why an upload failed and leaves the words alone", async () => {
    stubFetch(() => json({ error: "That file is over 8 MB" }, 413));
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const { container, onChange } = await mount("<p>Hello</p>");
    fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(["x"], "big.png", { type: "image/png" })] } });
    await waitFor(() => expect(alert).toHaveBeenCalledWith("That file is over 8 MB"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("opens the file picker from the Image tool", async () => {
    const { container, tool } = await mount("<p>Hello</p>");
    const opened = vi.spyOn(container.querySelector('input[type="file"]') as HTMLInputElement, "click");
    fireEvent.click(tool("Image"));
    expect(opened).toHaveBeenCalledTimes(1);
  });
});
