import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Responses } from "@/components/admin/Responses";
import { ADMIN_API } from "@/lib/admin/paths";
import type { Reflection } from "@/lib/admin/reflections";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch } from "../helpers";

const rows: Reflection[] = [
  { id: "r1", card: "Bottom of the mountain", text: "We know the summit.", shown: false, by: "visitor", createdAt: "2026-12-01T10:00:00.000Z" },
  { id: "r/2", card: "In a labyrinth", text: "Everyone has a map.", shown: true, by: "visitor", createdAt: "2026-12-02T11:30:00.000Z" },
];
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const row = (text: string) => screen.getByText(text).closest("tr") as HTMLTableRowElement;

describe("Responses", () => {
  it("says nothing has been shared yet when the list is empty", () => {
    render(<Responses rows={[]} />);
    expect(screen.getByText(/Nothing shared yet/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("lists each response with its card and when it came", () => {
    render(<Responses rows={rows} />);
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Response", "Card", "When", "On the card", ""]);
    expect(screen.getAllByRole("row")).toHaveLength(rows.length + 1);
    for (const r of rows) {
      const cells = within(row(r.text)).getAllByRole("cell").map((td) => td.textContent);
      expect(cells.slice(0, 3)).toEqual([r.text, r.card, when(r.createdAt)]);
    }
  });

  it("offers to show a hidden response and to hide a shown one", () => {
    render(<Responses rows={rows} />);
    expect(within(row(rows[0].text)).getByRole("button", { name: "Show on card" })).toHaveAttribute("aria-pressed", "false");
    expect(within(row(rows[1].text)).getByRole("button", { name: "Hide from card" })).toHaveAttribute("aria-pressed", "true");
  });

  it("puts a response on its card with a PATCH, then refreshes the page", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    render(<Responses rows={rows} />);
    await userEvent.click(within(row(rows[0].text)).getByRole("button", { name: "Show on card" }));
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/reflections/r1`);
    expect(method).toBe("PATCH");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    expect(body).toEqual({ shown: true });
    expect(nav.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("takes a response off its card, with its id made safe for the URL", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    render(<Responses rows={rows} />);
    await userEvent.click(within(row(rows[1].text)).getByRole("button", { name: "Hide from card" }));
    const { url, body } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/reflections/${encodeURIComponent("r/2")}`);
    expect(body).toEqual({ shown: false });
  });

  it("holds the row's buttons while its request is out, and no other row's", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    render(<Responses rows={rows} />);
    await userEvent.click(within(row(rows[0].text)).getByRole("button", { name: "Show on card" }));
    for (const b of within(row(rows[0].text)).getAllByRole("button")) expect(b).toBeDisabled();
    for (const b of within(row(rows[1].text)).getAllByRole("button")) expect(b).toBeEnabled();
    answer.resolve(json({ ok: true }));
    await vi.waitFor(() => expect(within(row(rows[0].text)).getByRole("button", { name: "Show on card" })).toBeEnabled());
  });

  it("deletes only after the editor confirms", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Responses rows={rows} />);
    await userEvent.click(within(row(rows[0].text)).getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith("Delete this response? It cannot be brought back.");
    expect(fetchMock).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await userEvent.click(within(row(rows[0].text)).getByRole("button", { name: "Delete" }));
    const { url, method } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/reflections/r1`);
    expect(method).toBe("DELETE");
    await vi.waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
  });

  it("shows the route's error, and does not refresh", async () => {
    stubFetch(() => json({ error: "Not signed in" }, 401));
    render(<Responses rows={rows} />);
    await userEvent.click(within(row(rows[0].text)).getByRole("button", { name: "Show on card" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not signed in");
    expect(nav.refresh).not.toHaveBeenCalled();
    expect(within(row(rows[0].text)).getByRole("button", { name: "Show on card" })).toBeEnabled();
  });

  it("says it could not save when the route gives no reason", async () => {
    stubFetch(() => new Response("oops", { status: 500 }));
    render(<Responses rows={rows} />);
    await userEvent.click(within(row(rows[0].text)).getByRole("button", { name: "Show on card" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save");
  });

  it("clears the error on the next try", async () => {
    let first = true;
    stubFetch(() => {
      if (first) { first = false; return json({ error: "Busy" }, 503); }
      return json({ ok: true });
    });
    render(<Responses rows={rows} />);
    const show = () => within(row(rows[0].text)).getByRole("button", { name: "Show on card" });
    await userEvent.click(show());
    await screen.findByRole("alert");
    await userEvent.click(show());
    await vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});
