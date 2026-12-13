import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/lead/route";
import { storeKeys } from "../../../helpers/store";
import { ORIGIN, jsonRequest, setEnv } from "../_admin";

const resend = vi.hoisted(() => ({
  send: vi.fn<(message: Record<string, unknown>) => Promise<{ error: unknown }>>(),
  keys: [] as string[],
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resend.send };
    constructor(key: string) {
      resend.keys.push(key);
    }
  },
}));

const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const CLARIFY = "https://api.clarify.ai/v1/workspaces/acme";

const CONTACT = { flow: "contact", name: "Pat Example", email: "pat@example.com", consent: true };

const post = (body: unknown, headers: Record<string, string> = {}) => POST(jsonRequest("/api/lead", "POST", body, headers));

interface Sent {
  url: string;
  init: RequestInit;
}

/** Answers Turnstile and Clarify; anything else fails the test. */
function stubNetwork(opts: { turnstile?: unknown; clarifyStatus?: number } = {}) {
  const sent: Sent[] = [];
  const fetchMock = vi.fn(async (input: string, init: RequestInit) => {
    sent.push({ url: input, init });
    if (input === TURNSTILE) return Response.json(opts.turnstile ?? { success: true });
    if (input.startsWith(CLARIFY)) return Response.json({ data: { id: "rec_1" } }, { status: opts.clarifyStatus ?? 200 });
    throw new Error(`unexpected request: ${input}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { sent, fetchMock, turnstile: () => sent.filter((s) => s.url === TURNSTILE), clarify: () => sent.filter((s) => s.url.startsWith(CLARIFY)) };
}

function notifyOn() {
  setEnv("LEAD_NOTIFY", "on");
  setEnv("RESEND_API_KEY", "re_test_key");
  setEnv("LEAD_NOTIFY_TO", "sales@example.com");
}

function clarifyOn() {
  setEnv("CLARIFY_API_KEY", "clarify-key");
  setEnv("CLARIFY_WORKSPACE", "acme");
}

beforeEach(() => {
  for (const name of ["LEAD_NOTIFY", "LEAD_NOTIFY_TO", "LEAD_NOTIFY_CC", "RESEND_API_KEY", "RESEND_FROM", "CLARIFY_API_KEY", "CLARIFY_WORKSPACE", "TURNSTILE_SECRET_KEY"]) setEnv(name, undefined);
  resend.send.mockReset();
  resend.send.mockResolvedValue({ error: null });
  resend.keys.length = 0;
});

describe("POST /api/lead: what it accepts", () => {
  it("answers 400 to a body that is not JSON", async () => {
    const res = await post("{ not json");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
  });

  it.each([
    ["no flow", { email: "pat@example.com" }, "flow"],
    ["an unknown flow", { flow: "newsletter", email: "pat@example.com" }, "flow"],
    ["no email", { flow: "teaser" }, "email"],
    ["an email that is not one", { flow: "teaser", email: "pat at example" }, "email"],
    ["an email over 200 characters", { flow: "teaser", email: `${"p".repeat(200)}@example.com` }, "email"],
    ["a name over 200 characters", { flow: "teaser", email: "pat@example.com", name: "n".repeat(201) }, "name"],
    ["a message over 5000 characters", { flow: "teaser", email: "pat@example.com", message: "m".repeat(5001) }, "message"],
    ["an unknown reason", { flow: "teaser", email: "pat@example.com", reason: "spam" }, "reason"],
    ["an unknown team size", { flow: "talk", name: "Pat", email: "pat@example.com", teamSize: "5" }, "teamSize"],
    ["an unknown tier", { flow: "talk", name: "Pat", email: "pat@example.com", tier: "platinum" }, "tier"],
    ["an unknown intent", { flow: "start", email: "pat@example.com", intent: "orgq" }, "intent"],
    ["an unknown stage", { flow: "teaser", email: "pat@example.com", stage: "half" }, "stage"],
    ["answers that are not numbers", { flow: "teaser", email: "pat@example.com", answers: { work_amount: "6" } }, "answers"],
    ["consent that is not a boolean", { flow: "teaser", email: "pat@example.com", consent: "yes" }, "consent"],
    ["a Turnstile token over 4096 characters", { flow: "teaser", email: "pat@example.com", turnstileToken: "t".repeat(4097) }, "turnstileToken"],
    ["a contact with no name", { flow: "contact", email: "pat@example.com", consent: true }, "name"],
    ["a contact with a blank name", { ...CONTACT, name: "   " }, "name"],
    ["a contact without consent", { flow: "contact", name: "Pat", email: "pat@example.com" }, "consent"],
    ["a contact with consent false", { ...CONTACT, consent: false }, "consent"],
    ["a call booking with no name", { flow: "talk", email: "pat@example.com" }, "name"],
    ["a careers note with no name", { flow: "careers", email: "pat@example.com", message: "Hello" }, "message"],
    ["a careers note with no note", { flow: "careers", email: "pat@example.com", name: "Pat" }, "message"],
  ])("answers 400 to %s, naming the field, and delivers nothing", async (_name, body, field) => {
    notifyOn();
    clarifyOn();
    const { fetchMock } = stubNetwork();
    const res = await post(body);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(Object.keys(json.errors)).toContain(field);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(resend.send).not.toHaveBeenCalled();
  });

  it.each([
    ["teaser", { flow: "teaser", email: "pat@example.com" }],
    ["start", { flow: "start", email: "pat@example.com", intent: "leadq" }],
    ["solutions", { flow: "solutions", email: "pat@example.com", pick: "Supported" }],
    ["talk", { flow: "talk", name: "Pat", email: "pat@example.com", teamSize: "11-50", tier: "orgq" }],
    ["contact", CONTACT],
    ["careers", { flow: "careers", name: "Pat", email: "pat@example.com", message: "I would like to work with you." }],
  ])("accepts the %s flow", async (_flow, body) => {
    const res = await post(body);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("answers ok with no sink configured, and stores nothing", async () => {
    const { fetchMock } = stubNetwork();
    const res = await post(CONTACT);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(resend.send).not.toHaveBeenCalled();
    expect(storeKeys()).toEqual([]);
  });
});

describe("POST /api/lead: the honeypot", () => {
  it("answers a filled honeypot as it would a person, and delivers nothing", async () => {
    notifyOn();
    clarifyOn();
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    const { fetchMock } = stubNetwork();
    const res = await post({ ...CONTACT, company_website: "https://spam.example", turnstileToken: "tok" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("delivers when the honeypot is sent empty", async () => {
    notifyOn();
    const res = await post({ ...CONTACT, company_website: "" });
    expect(res.status).toBe(200);
    expect(resend.send).toHaveBeenCalledOnce();
  });

  it("still validates first: a bot's bad form gets the 400 a person's would", async () => {
    const res = await post({ flow: "contact", email: "nope", company_website: "https://spam.example" });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/lead: Turnstile", () => {
  it("is not asked when no secret is set, token or not", async () => {
    notifyOn();
    const { turnstile } = stubNetwork();
    expect((await post(CONTACT)).status).toBe(200);
    expect((await post({ ...CONTACT, turnstileToken: "tok" })).status).toBe(200);
    expect(turnstile()).toEqual([]);
    expect(resend.send).toHaveBeenCalledTimes(2);
  });

  it("refuses a form with no token when a secret is set, without asking Cloudflare", async () => {
    notifyOn();
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    const { fetchMock } = stubNetwork();
    const res = await post(CONTACT);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("posts the secret, the token and the visitor's first forwarded address to siteverify", async () => {
    notifyOn();
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    const { turnstile } = stubNetwork();
    const res = await post({ ...CONTACT, turnstileToken: "tok-123" }, { "x-forwarded-for": " 203.0.113.9 , 10.0.0.1" });
    expect(res.status).toBe(200);
    expect(turnstile()).toHaveLength(1);
    const { init } = turnstile()[0];
    expect(init.method).toBe("POST");
    const form = init.body as URLSearchParams;
    expect(Object.fromEntries(form)).toEqual({ secret: "turnstile-secret", response: "tok-123", remoteip: "203.0.113.9" });
    expect(resend.send).toHaveBeenCalledOnce();
  });

  it("sends no remoteip when there is no forwarded address", async () => {
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    const { turnstile } = stubNetwork();
    await post({ ...CONTACT, turnstileToken: "tok-123" });
    expect((turnstile()[0].init.body as URLSearchParams).has("remoteip")).toBe(false);
  });

  it.each([
    ["Cloudflare says no", { success: false, "error-codes": ["invalid-input-response"] }],
    ["Cloudflare's answer has no verdict", {}],
    ["the verdict is not exactly true", { success: "true" }],
  ])("refuses when %s, and delivers nothing", async (_name, verdict) => {
    notifyOn();
    clarifyOn();
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    const { clarify } = stubNetwork({ turnstile: verdict });
    const res = await post({ ...CONTACT, turnstileToken: "tok-123" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
    expect(clarify()).toEqual([]);
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("refuses when the check itself fails", async () => {
    notifyOn();
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ ...CONTACT, turnstileToken: "tok-123" });
    expect(res.status).toBe(400);
    expect(error).toHaveBeenCalledOnce();
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("refuses when Cloudflare answers something that is not JSON", async () => {
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 502 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post({ ...CONTACT, turnstileToken: "tok-123" })).status).toBe(400);
  });
});

describe("POST /api/lead: what goes out", () => {
  it("emails the lead to the notify address, replying to the visitor", async () => {
    notifyOn();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-17T15:00:00.000Z"));
    const res = await post(
      { ...CONTACT, name: "  Pat Example ", organization: "Acme", phone: "", message: "Hello there", source: "newsletter", company_website: "", turnstileToken: "tok-123" },
      { referer: `${ORIGIN}/contact?utm_source=newsletter` },
    );
    expect(res.status).toBe(200);
    expect(resend.keys).toEqual(["re_test_key"]);
    expect(resend.send).toHaveBeenCalledOnce();
    const message = resend.send.mock.calls[0][0];
    expect(message.from).toBe("SAMUH site <onboarding@resend.dev>");
    expect(message.to).toEqual(["sales@example.com"]);
    expect(message).not.toHaveProperty("cc");
    expect(message.replyTo).toBe("pat@example.com");
    expect(message.subject).toBe("New lead: contact · Pat Example · Acme");
    expect(String(message.text).split("\n")).toEqual([
      "Flow: contact",
      "Name: Pat Example",
      "Email: pat@example.com",
      "Organization: Acme",
      "Agreed to be contacted: yes",
      "Message: Hello there",
      "Source: newsletter",
      "Page: /contact",
      "Submitted: 2026-11-17T15:00:00.000Z",
    ]);
  });

  it("never passes the honeypot or the Turnstile token on", async () => {
    notifyOn();
    clarifyOn();
    setEnv("TURNSTILE_SECRET_KEY", "turnstile-secret");
    const { clarify } = stubNetwork();
    await post({ ...CONTACT, turnstileToken: "tok-secret-123" });
    expect(JSON.stringify(resend.send.mock.calls)).not.toContain("tok-secret-123");
    expect(JSON.stringify(resend.send.mock.calls)).not.toContain("company_website");
    for (const call of clarify()) expect(String(call.init.body)).not.toContain("tok-secret-123");
  });

  it("sends to every address in LEAD_NOTIFY_TO and copies LEAD_NOTIFY_CC, from RESEND_FROM", async () => {
    notifyOn();
    setEnv("LEAD_NOTIFY_TO", "one@example.com, two@example.com");
    setEnv("LEAD_NOTIFY_CC", "three@example.com");
    setEnv("RESEND_FROM", "SAMUH <site@example.com>");
    await post(CONTACT);
    const message = resend.send.mock.calls[0][0];
    expect(message.to).toEqual(["one@example.com", "two@example.com"]);
    expect(message.cc).toEqual(["three@example.com"]);
    expect(message.from).toBe("SAMUH <site@example.com>");
  });

  it.each([
    ["no referer", {}],
    ["a referer that is not a URL", { referer: "not a url" }],
  ])("records the page as unknown with %s", async (_name, headers) => {
    notifyOn();
    await post(CONTACT, headers);
    expect(resend.send.mock.calls[0][0].text).toContain("Page: unknown");
  });

  it("lists the teaser's answers one to a line", async () => {
    notifyOn();
    await post({ flow: "teaser", email: "pat@example.com", stage: "complete", answers: { work_amount: 6, work_purpose: 8 } });
    const text = String(resend.send.mock.calls[0][0].text);
    expect(text).toContain("Answers:\n  work_amount: 6\n  work_purpose: 8");
  });

  it("upserts the company and the person in Clarify, then leaves a note on the person", async () => {
    clarifyOn();
    const { clarify } = stubNetwork();
    const res = await post({ ...CONTACT, organization: "Acme", role: "Head of People" }, { referer: `${ORIGIN}/contact` });
    expect(res.status).toBe(200);
    const calls = clarify();
    expect(calls.map((c) => c.url)).toEqual([`${CLARIFY}/objects/company/records`, `${CLARIFY}/objects/person/records`, `${CLARIFY}/comments`]);
    for (const call of calls) {
      expect(call.init.method).toBe("POST");
      expect(call.init.headers).toEqual({ authorization: "api-key clarify-key", "content-type": "application/json", accept: "application/json" });
    }
    const [company, person, comment] = calls.map((c) => JSON.parse(String(c.init.body)));
    expect(company).toEqual({ match_on: "domains", data: { type: "company", attributes: { name: "Acme", domains: { items: ["example.com"] } } } });
    expect(person).toEqual({
      match_on: "email_addresses",
      data: {
        type: "person",
        attributes: { email_addresses: { items: ["pat@example.com"] }, name: { first_name: "Pat", last_name: "Example" }, job_title: "Head of People", company_id: "rec_1" },
      },
    });
    expect(comment.entity).toBe("person");
    expect(comment.owner_id).toBe("rec_1");
    expect(JSON.stringify(comment.message)).toContain("Website lead: contact. Page /contact");
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("sends the teaser's email-only post to Clarify and not to the inbox", async () => {
    notifyOn();
    clarifyOn();
    const { clarify } = stubNetwork();
    const res = await post({ flow: "teaser", email: "pat@example.com", stage: "email" });
    expect(res.status).toBe(200);
    expect(resend.send).not.toHaveBeenCalled();
    expect(clarify().map((c) => c.url)).toEqual([`${CLARIFY}/objects/company/records`, `${CLARIFY}/objects/person/records`]);
  });

  it("sends a careers note to the inbox and never to Clarify", async () => {
    notifyOn();
    clarifyOn();
    const { fetchMock } = stubNetwork();
    const res = await post({ flow: "careers", name: "Pat Example", email: "pat@example.com", message: "I would like to work with you." });
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(resend.send.mock.calls[0][0].subject).toBe("Careers note: careers · Pat Example");
  });

  it("answers ok when the inbox fails and Clarify takes the lead", async () => {
    notifyOn();
    clarifyOn();
    resend.send.mockResolvedValue({ error: { message: "rate limited" } });
    stubNetwork();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post(CONTACT)).status).toBe(200);
  });

  it("answers ok when Clarify fails and the inbox takes the lead", async () => {
    notifyOn();
    clarifyOn();
    stubNetwork({ clarifyStatus: 500 });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post(CONTACT)).status).toBe(200);
    expect(resend.send).toHaveBeenCalledOnce();
  });

  it("answers 502 and logs the whole lead when every configured sink fails", async () => {
    notifyOn();
    clarifyOn();
    resend.send.mockRejectedValue(new Error("resend down"));
    stubNetwork({ clarifyStatus: 500 });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post(CONTACT);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false });
    const undelivered = error.mock.calls.find((c) => c[0] === "[lead] undelivered");
    expect(undelivered).toBeDefined();
    expect(JSON.parse(String(undelivered?.[1]))).toMatchObject({ flow: "contact", name: "Pat Example", email: "pat@example.com", consent: true, page: "unknown" });
  });

  it("answers 502 when notify is on with no Resend key and Clarify is not set", async () => {
    setEnv("LEAD_NOTIFY", "on");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post(CONTACT);
    expect(res.status).toBe(502);
    expect(resend.send).not.toHaveBeenCalled();
  });
});
