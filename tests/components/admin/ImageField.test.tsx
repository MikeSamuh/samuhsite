import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { IMAGE_ACCEPT, ImageField, uploadImage } from "@/components/admin/ImageField";
import { ADMIN_API } from "@/lib/admin/paths";
import { deferred, json, stubFetch, type FetchArgs } from "../helpers";

const png = () => new File(["png"], "team.png", { type: "image/png" });
const HELP = "jpg, png, webp, gif, svg or avif, under 8 MB. Drop a file here to upload it.";

/** what a fetch stub was sent as its form */
const form = (mock: { mock: { calls: FetchArgs[] } }, n = 0) => mock.mock.calls[n][1]?.body as FormData;
const fileInput = (container: HTMLElement) => container.querySelector('input[type="file"]') as HTMLInputElement;

/** the field over real state, as an editor holds it */
function Held({ start = "", onChange, folder }: { start?: string; onChange?: (v: string) => void; folder?: string }) {
  const [value, setValue] = useState(start);
  return <ImageField value={value} onChange={(v) => { setValue(v); onChange?.(v); }} folder={folder} />;
}

describe("uploadImage", () => {
  it("posts the file and its folder to the upload route and returns the URL", async () => {
    const fetchMock = stubFetch(() => json({ url: "https://blob.example/insights/team.png" }));
    const file = png();
    await expect(uploadImage(file, "insights")).resolves.toBe("https://blob.example/insights/team.png");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${ADMIN_API}/upload`);
    expect(init?.method).toBe("POST");
    expect(form(fetchMock).get("folder")).toBe("insights");
    expect((form(fetchMock).get("file") as File).name).toBe("team.png");
  });

  it("files it under uploads unless told otherwise", async () => {
    const fetchMock = stubFetch(() => json({ url: "/x.png" }));
    await uploadImage(png());
    expect(form(fetchMock).get("folder")).toBe("uploads");
  });

  it("throws the route's reason when it refuses, or a plain one when it gives none", async () => {
    stubFetch(() => json({ error: "That file is over 8 MB" }, 413));
    await expect(uploadImage(png())).rejects.toThrow("That file is over 8 MB");
    stubFetch(() => json({}, 500));
    await expect(uploadImage(png())).rejects.toThrow("Upload failed");
  });
});

describe("ImageField", () => {
  it("with no image: says so, offers an upload and no Clear", () => {
    const { container } = render(<ImageField value="" onChange={vi.fn()} />);
    expect(screen.getByText("No image")).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload image" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    expect(screen.getByText(HELP)).toBeInTheDocument();
  });

  it("with an image: shows it, and offers Replace and Clear", () => {
    const { container } = render(<ImageField value="/metaphor/maze.png" onChange={vi.fn()} />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/metaphor/maze.png");
    expect(screen.getByRole("button", { name: "Replace image" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Image path or URL" })).toHaveValue("/metaphor/maze.png");
  });

  it("keeps the browser's file input hidden, for images only, and opens it from the button", async () => {
    const { container } = render(<ImageField value="" onChange={vi.fn()} />);
    const input = fileInput(container);
    expect(input).toHaveAttribute("hidden");
    expect(input).toHaveAttribute("accept", IMAGE_ACCEPT);
    const opened = vi.spyOn(input, "click");
    await userEvent.click(screen.getByRole("button", { name: "Upload image" }));
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("takes a pasted path or URL", async () => {
    const onChange = vi.fn();
    render(<Held onChange={onChange} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Image path or URL" }), "/a.png");
    expect(onChange).toHaveBeenLastCalledWith("/a.png");
  });

  it("clears the image", async () => {
    const onChange = vi.fn();
    render(<Held start="/a.png" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith("");
    expect(screen.getByText("No image")).toBeInTheDocument();
  });

  it("uploads a chosen file to its folder and reports the URL", async () => {
    const answer = deferred<Response>();
    const fetchMock = stubFetch(() => answer.promise);
    const onChange = vi.fn();
    const { container } = render(<Held onChange={onChange} folder="metaphor" />);
    fireEvent.change(fileInput(container), { target: { files: [png()] } });

    expect(await screen.findByRole("button", { name: "Uploading…" })).toBeDisabled();
    expect(form(fetchMock).get("folder")).toBe("metaphor");

    answer.resolve(json({ url: "https://blob.example/metaphor/team.png" }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith("https://blob.example/metaphor/team.png"));
    expect(await screen.findByRole("button", { name: "Replace image" })).toBeEnabled();
    expect(container.querySelector("img")).toHaveAttribute("src", "https://blob.example/metaphor/team.png");
  });

  it("uploads a file dropped on the field", async () => {
    const fetchMock = stubFetch(() => json({ url: "/dropped.png" }));
    const onChange = vi.fn();
    const { container } = render(<Held onChange={onChange} />);
    const zone = container.querySelector(".adm-image") as HTMLElement;

    fireEvent.dragOver(zone);
    expect(zone).toHaveAttribute("data-over", "true");
    fireEvent.dragLeave(zone);
    expect(zone).not.toHaveAttribute("data-over");

    fireEvent.drop(zone, { dataTransfer: { files: [png()] } });
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith("/dropped.png"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(zone).not.toHaveAttribute("data-over");
  });

  it("shows why an upload failed, keeps the image it had, and can be tried again", async () => {
    stubFetch(() => json({ error: "That file is over 8 MB" }, 413));
    const onChange = vi.fn();
    const { container } = render(<Held start="/old.png" onChange={onChange} />);
    fireEvent.change(fileInput(container), { target: { files: [png()] } });
    expect(await screen.findByText("That file is over 8 MB")).toHaveClass("adm-note-error");
    expect(onChange).not.toHaveBeenCalled();
    expect(container.querySelector("img")).toHaveAttribute("src", "/old.png");
    expect(screen.getByRole("button", { name: "Replace image" })).toBeEnabled();

    stubFetch(() => json({ url: "/new.png" }));
    fireEvent.change(fileInput(container), { target: { files: [png()] } });
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith("/new.png"));
    expect(screen.queryByText("That file is over 8 MB")).not.toBeInTheDocument();
    expect(screen.getByText(HELP)).toBeInTheDocument();
  });
});
