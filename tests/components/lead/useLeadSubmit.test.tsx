import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLeadSubmit } from "@/components/lead/useLeadSubmit";
import { call, deferred, json, stubFetch, stubGtag } from "../helpers";

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("useLeadSubmit: submit", () => {
  it("posts the input, the flow and the UTM params to /api/lead as JSON", async () => {
    window.history.replaceState(null, "", "/?utm_source=newsletter&utm_medium=email&utm_campaign=launch");
    const fetchMock = stubFetch(() => json({ ok: true }));
    const { result } = renderHook(() => useLeadSubmit("contact"));

    let sent = false;
    await act(async () => {
      sent = await result.current.submit({ email: "a@b.co", name: "Ada" });
    });

    expect(sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    expect(body).toEqual({ email: "a@b.co", name: "Ada", source: "newsletter", medium: "email", campaign: "launch", flow: "contact" });
  });

  it("goes from idle to pending to done", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    const { result } = renderHook(() => useLeadSubmit("start"));
    expect(result.current.state).toBe("idle");

    let pending!: Promise<boolean>;
    act(() => {
      pending = result.current.submit({ email: "a@b.co" });
    });
    expect(result.current.state).toBe("pending");

    await act(async () => {
      answer.resolve(json({ ok: true }));
      await pending;
    });
    expect(result.current.state).toBe("done");
    expect(result.current.attempt).toBe(0);
  });

  it("tracks lead_submit with the flow once the lead is taken", async () => {
    const gtag = stubGtag();
    stubFetch(() => json({ ok: true }));
    const { result } = renderHook(() => useLeadSubmit("careers"));
    await act(async () => {
      await result.current.submit({ email: "a@b.co" });
    });
    expect(gtag).toHaveBeenCalledWith("event", "lead_submit", { flow: "careers" });
  });

  it.each([
    ["the route answers with an error status", () => json({ ok: false }, 400)],
    ["the route answers 200 without ok", () => json({})],
    ["the answer is not JSON", () => new Response("<html>", { status: 502 })],
  ])("ends in error when %s", async (_name, answer) => {
    const gtag = stubGtag();
    stubFetch(answer);
    const { result } = renderHook(() => useLeadSubmit("contact"));
    let sent = true;
    await act(async () => {
      sent = await result.current.submit({ email: "a@b.co" });
    });
    expect(sent).toBe(false);
    expect(result.current.state).toBe("error");
    expect(result.current.attempt).toBe(1);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("ends in error when the network fails, and counts each failure", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    const { result } = renderHook(() => useLeadSubmit("contact"));
    await act(async () => {
      await result.current.submit({ email: "a@b.co" });
    });
    await act(async () => {
      await result.current.submit({ email: "a@b.co" });
    });
    expect(result.current.state).toBe("error");
    expect(result.current.attempt).toBe(2);
  });
});

describe("useLeadSubmit: send", () => {
  it("posts the same shape and leaves the form's state alone", async () => {
    const gtag = stubGtag();
    const fetchMock = stubFetch(() => json({ ok: true }));
    const { result } = renderHook(() => useLeadSubmit("teaser"));
    let sent = false;
    await act(async () => {
      sent = await result.current.send({ email: "a@b.co", stage: "email", answers: { work_amount: 6 } });
    });
    expect(sent).toBe(true);
    const { url, method, body } = call(fetchMock);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(body).toEqual({ email: "a@b.co", stage: "email", answers: { work_amount: 6 }, flow: "teaser" });
    expect(result.current.state).toBe("idle");
    expect(result.current.attempt).toBe(0);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("answers false on an error status or a network failure, still without touching the state", async () => {
    stubFetch(() => json({ ok: false }, 500));
    const { result } = renderHook(() => useLeadSubmit("teaser"));
    let sent = true;
    await act(async () => {
      sent = await result.current.send({ email: "a@b.co" });
    });
    expect(sent).toBe(false);

    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    await act(async () => {
      sent = await result.current.send({ email: "a@b.co" });
    });
    expect(sent).toBe(false);
    expect(result.current.state).toBe("idle");
    expect(result.current.attempt).toBe(0);
  });
});
