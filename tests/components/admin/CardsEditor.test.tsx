import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CardsEditor } from "@/components/admin/CardsEditor";
import type { Card } from "@/lib/admin/cards";
import { ADMIN_API } from "@/lib/admin/paths";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch } from "../helpers";

const initial: Card[] = [
  { id: "maze", name: "In a labyrinth", image: "/metaphor/maze.png" },
  { id: "mountain", name: "Bottom of the mountain", image: "/metaphor/mountain.png" },
  { id: "blank", name: "", image: "" },
];

const names = () => screen.getAllByRole("textbox", { name: "Name" }).map((i) => (i as HTMLInputElement).value);
const status = () => document.querySelector(".adm-savebar-status");
const save = () => screen.getByRole("button", { name: "Save" });
const cardOf = (n: number) => document.querySelectorAll<HTMLElement>(".adm-card-item")[n];

const reload = vi.fn();
beforeEach(() => {
  reload.mockClear();
  vi.stubGlobal("location", { href: "http://localhost/", reload });
});

describe("CardsEditor: the deck", () => {
  it("lists each card with its name, its drawing and its place", () => {
    render(<CardsEditor initial={initial} stored={false} />);
    expect(names()).toEqual(["In a labyrinth", "Bottom of the mountain", ""]);
    expect(cardOf(0).querySelector(".adm-card-art img")).toHaveAttribute("src", "/metaphor/maze.png");
    expect(within(cardOf(2)).getByText("No drawing")).toBeInTheDocument();
    expect(within(cardOf(1)).getByText("2 of 3")).toBeInTheDocument();
  });

  it("counts the deck, announces the status politely, and has nothing to save yet", () => {
    render(<CardsEditor initial={initial} stored={false} />);
    expect(status()).toHaveTextContent("3 cards in the deck");
    expect(status()).toHaveAttribute("aria-live", "polite");
    expect(save()).toBeDisabled();
  });

  it("says one card, not one cards", () => {
    render(<CardsEditor initial={initial.slice(0, 1)} stored={false} />);
    expect(status()).toHaveTextContent("1 card in the deck");
  });

  it("offers Reset only when a saved list exists", () => {
    const { unmount } = render(<CardsEditor initial={initial} stored={false} />);
    expect(screen.queryByRole("button", { name: "Reset to the code" })).not.toBeInTheDocument();
    unmount();
    render(<CardsEditor initial={initial} stored />);
    expect(screen.getByRole("button", { name: "Reset to the code" })).toBeEnabled();
  });
});

describe("CardsEditor: editing", () => {
  it("renames a card and marks the deck unsaved", async () => {
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.type(screen.getAllByRole("textbox", { name: "Name" })[2], "At sea");
    expect(names()[2]).toBe("At sea");
    expect(status()).toHaveTextContent("Unsaved changes");
    expect(save()).toBeEnabled();
  });

  it("moves a card up and down, and not past either end", async () => {
    render(<CardsEditor initial={initial} stored={false} />);
    expect(within(cardOf(0)).getByRole("button", { name: "Move up" })).toBeDisabled();
    expect(within(cardOf(2)).getByRole("button", { name: "Move down" })).toBeDisabled();

    await userEvent.click(within(cardOf(0)).getByRole("button", { name: "Move down" }));
    expect(names()).toEqual(["Bottom of the mountain", "In a labyrinth", ""]);
    await userEvent.click(within(cardOf(2)).getByRole("button", { name: "Move up" }));
    expect(names()).toEqual(["Bottom of the mountain", "", "In a labyrinth"]);
    expect(status()).toHaveTextContent("Unsaved changes");
  });

  it("deletes a card only after the editor confirms, naming it", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.click(within(cardOf(0)).getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith('Delete "In a labyrinth" from the deck?');
    expect(names()).toHaveLength(3);
    expect(save()).toBeDisabled();

    confirm.mockReturnValue(true);
    await userEvent.click(within(cardOf(0)).getByRole("button", { name: "Delete" }));
    expect(names()).toEqual(["Bottom of the mountain", ""]);
    expect(status()).toHaveTextContent("Unsaved changes");
  });

  it("asks about this card when the one to delete has no name", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.click(within(cardOf(2)).getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith('Delete "this card" from the deck?');
  });

  it("adds an empty card at the end", async () => {
    render(<CardsEditor initial={initial.slice(0, 2)} stored={false} />);
    await userEvent.click(screen.getByRole("button", { name: "+ Add a card" }));
    expect(names()).toEqual(["In a labyrinth", "Bottom of the mountain", ""]);
    expect(within(cardOf(2)).getByText("3 of 3")).toBeInTheDocument();
    expect(within(cardOf(2)).getByText("No drawing")).toBeInTheDocument();
    expect(status()).toHaveTextContent("Unsaved changes");
  });

  it("takes a pasted path as a card's drawing", async () => {
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.type(within(cardOf(2)).getByRole("textbox", { name: "Image path or URL" }), "/metaphor/sea.png");
    expect(cardOf(2).querySelector(".adm-card-art img")).toHaveAttribute("src", "/metaphor/sea.png");
  });
});

describe("CardsEditor: saving", () => {
  it("replaces the whole list with a PUT, shows what came back and refreshes the page", async () => {
    const back: Card[] = [{ id: "mountain", name: "Bottom of the mountain", image: "/metaphor/mountain.png" }, { id: "maze", name: "In a labyrinth, tidied", image: "/metaphor/maze.png" }];
    const fetchMock = stubFetch(() => json({ items: back }));
    render(<CardsEditor initial={initial.slice(0, 2)} stored={false} />);
    await userEvent.click(within(cardOf(0)).getByRole("button", { name: "Move down" }));
    await userEvent.click(save());

    await vi.waitFor(() => expect(status()).toHaveTextContent("Saved. The home page shows the new deck."));
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/cards`);
    expect(method).toBe("PUT");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    expect(body).toEqual({ items: [initial[1], initial[0]] });
    expect(names()).toEqual(back.map((c) => c.name));
    expect(nav.refresh).toHaveBeenCalledTimes(1);
    expect(save()).toBeDisabled();
  });

  it("says it is saving and holds the buttons while the request is out", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    render(<CardsEditor initial={initial} stored />);
    await userEvent.type(screen.getAllByRole("textbox", { name: "Name" })[2], "x");
    await userEvent.click(save());
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reset to the code" })).toBeDisabled();
    answer.resolve(json({ items: initial }));
    await vi.waitFor(() => expect(status()).toHaveTextContent("Saved."));
  });

  it("shows the route's error, keeps the edits and lets the editor try again", async () => {
    stubFetch(() => json({ error: "Every card needs a drawing" }, 400));
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.type(screen.getAllByRole("textbox", { name: "Name" })[2], "At sea");
    await userEvent.click(save());
    await vi.waitFor(() => expect(status()).toHaveTextContent("Every card needs a drawing"));
    expect(names()[2]).toBe("At sea");
    expect(save()).toBeEnabled();
    expect(nav.refresh).not.toHaveBeenCalled();
  });

  it("says it could not save when the answer is not JSON", async () => {
    stubFetch(() => new Response("oops", { status: 500 }));
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.type(screen.getAllByRole("textbox", { name: "Name" })[2], "x");
    await userEvent.click(save());
    await vi.waitFor(() => expect(status()).toHaveTextContent("Could not save"));
  });

  it("goes back to Unsaved changes when the deck is edited after a save", async () => {
    stubFetch(() => json({ items: initial }));
    render(<CardsEditor initial={initial} stored={false} />);
    await userEvent.type(screen.getAllByRole("textbox", { name: "Name" })[2], "x");
    await userEvent.click(save());
    await vi.waitFor(() => expect(status()).toHaveTextContent("Saved."));
    await userEvent.type(screen.getAllByRole("textbox", { name: "Name" })[2], "y");
    expect(status()).toHaveTextContent("Unsaved changes");
  });
});

describe("CardsEditor: reset", () => {
  it("deletes the saved list only after the editor confirms, then reloads", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<CardsEditor initial={initial} stored />);
    await userEvent.click(screen.getByRole("button", { name: "Reset to the code" }));
    expect(confirm).toHaveBeenCalledWith("Go back to the two cards in the code? The saved list is deleted.");
    expect(fetchMock).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Reset to the code" }));
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    const { url, method } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/cards`);
    expect(method).toBe("DELETE");
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("says it could not reset, and does not reload, when the route refuses", async () => {
    stubFetch(() => json({}, 500));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<CardsEditor initial={initial} stored />);
    await userEvent.click(screen.getByRole("button", { name: "Reset to the code" }));
    await vi.waitFor(() => expect(status()).toHaveTextContent("Could not reset"));
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Reset to the code" })).toBeEnabled();
  });
});
