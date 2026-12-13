import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/admin/LoginForm";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch } from "../helpers";

const email = () => screen.getByRole("textbox", { name: "Work email" });
const button = () => screen.getByRole("button", { name: "Email me a link" });

describe("LoginForm", () => {
  it("asks for a work email, required, with the focus in it", () => {
    render(<LoginForm />);
    expect(email()).toHaveAttribute("type", "email");
    expect(email()).toBeRequired();
    expect(email()).toHaveFocus();
    expect(button()).toHaveAttribute("type", "submit");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Team members only.")).toBeInTheDocument();
  });

  it("says so when the link that brought the editor back had expired", () => {
    nav.search = "error=expired";
    render(<LoginForm />);
    expect(screen.getByRole("alert")).toHaveTextContent("That link has expired or was already used. Ask for a new one.");
    expect(screen.getByRole("alert")).toHaveClass("adm-note-error");
  });

  it("posts the address to the login route and shows the route's answer", async () => {
    const fetchMock = stubFetch(() => json({ message: "If that address is on the list, a link is on its way." }));
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org");
    await user.click(button());

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Check your inbox");
    expect(status).toHaveTextContent("If that address is on the list, a link is on its way.");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Local dev")).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/login`);
    expect(method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(body).toEqual({ email: "ada@samuh.org" });
  });

  it("sends where the editor was headed along with the address", async () => {
    nav.search = `next=${encodeURIComponent(`${ADMIN_BASE}/blog`)}`;
    const fetchMock = stubFetch(() => json({ message: "Sent." }));
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org{Enter}");
    await screen.findByRole("status");
    expect(call(fetchMock).body).toEqual({ email: "ada@samuh.org", next: `${ADMIN_BASE}/blog` });
  });

  it("shows the link itself where no email is configured", async () => {
    stubFetch(() => json({ message: "Sent.", devLink: "http://localhost:3000/verify?token=abc" }));
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org{Enter}");
    expect(await screen.findByRole("link", { name: "open the admin" })).toHaveAttribute("href", "http://localhost:3000/verify?token=abc");
    expect(screen.getByText("Local dev")).toBeInTheDocument();
  });

  it("says it is sending and holds the button while the post is out", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org{Enter}");
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    answer.resolve(json({ message: "Sent." }));
    await screen.findByRole("status");
  });

  it("keeps the form and shows the route's message when it refuses", async () => {
    stubFetch(() => json({ message: "Too many tries. Wait a minute." }, 429));
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Too many tries. Wait a minute.");
    expect(alert).toHaveClass("adm-note-error");
    expect(email()).toHaveValue("ada@samuh.org");
    expect(button()).toBeEnabled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("says something went wrong when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
    expect(button()).toBeEnabled();
  });

  it("goes back to the form for a different address", async () => {
    stubFetch(() => json({ message: "Sent." }));
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(email(), "ada@samuh.org{Enter}");
    await user.click(await screen.findByRole("button", { name: "Use a different address" }));
    expect(email()).toBeInTheDocument();
    expect(button()).toBeEnabled();
  });
});
