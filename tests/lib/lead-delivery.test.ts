import { beforeEach, describe, expect, it, vi } from "vitest";
import { deliver } from "@/lib/lead-delivery";
import type { Lead } from "@/lib/lead";

const h = vi.hoisted(() => ({
  send: vi.fn<(mail: Record<string, unknown>) => Promise<{ error: unknown }>>(),
  key: vi.fn<(key: string) => void>(),
  upsertLead: vi.fn<(lead: unknown) => Promise<"ok" | "failed" | "skipped">>(),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: h.send };
    constructor(key: string) {
      h.key(key);
    }
  },
}));
vi.mock("@/lib/clarify", () => ({ upsertLead: h.upsertLead }));

const lead = (over: Partial<Lead> = {}): Lead => ({
  flow: "contact",
  name: "Ada Lovelace",
  email: "ada@acme.com",
  organization: "Acme",
  page: "/contact",
  submittedAt: "2026-12-13T10:00:00.000Z",
  ...over,
});

const mail = () => h.send.mock.calls[0][0];

let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  h.send.mockReset().mockResolvedValue({ error: null });
  h.key.mockReset();
  h.upsertLead.mockReset().mockResolvedValue("skipped");
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
  process.env.LEAD_NOTIFY = "on";
  process.env.RESEND_API_KEY = "re_test";
  process.env.LEAD_NOTIFY_TO = "jake@example.com";
  delete process.env.LEAD_NOTIFY_CC;
  delete process.env.RESEND_FROM;
});

describe("deliver, the notify email", () => {
  it("goes through Resend with the key, to the notify address, replying to the lead", async () => {
    expect(await deliver(lead())).toEqual({ delivered: true });
    expect(h.key).toHaveBeenCalledWith("re_test");
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(mail()).toEqual({
      from: "SAMUH site <onboarding@resend.dev>",
      to: ["jake@example.com"],
      replyTo: "ada@acme.com",
      subject: "New lead: contact · Ada Lovelace · Acme",
      text: ["Flow: contact", "Name: Ada Lovelace", "Email: ada@acme.com", "Organization: Acme", "Page: /contact", "Submitted: 2026-12-13T10:00:00.000Z"].join("\n"),
    });
  });

  it("takes several addresses in LEAD_NOTIFY_TO and LEAD_NOTIFY_CC, comma separated", async () => {
    process.env.LEAD_NOTIFY_TO = " jake@example.com, mike@example.com ,";
    process.env.LEAD_NOTIFY_CC = "a@example.com,, b@example.com";
    await deliver(lead());
    expect(mail().to).toEqual(["jake@example.com", "mike@example.com"]);
    expect(mail().cc).toEqual(["a@example.com", "b@example.com"]);
  });

  it("sends no cc key when LEAD_NOTIFY_CC holds no address", async () => {
    process.env.LEAD_NOTIFY_CC = " , ";
    await deliver(lead());
    expect(mail()).not.toHaveProperty("cc");
  });

  it("sends from RESEND_FROM when it is set", async () => {
    process.env.RESEND_FROM = "SAMUH <site@example.com>";
    await deliver(lead());
    expect(mail().from).toBe("SAMUH <site@example.com>");
  });

  it("builds the subject from the flow, the name and the organization, each on one line", async () => {
    await deliver(lead({ name: " Ada\n  Lovelace ", organization: undefined }));
    expect(mail().subject).toBe("New lead: contact · Ada Lovelace");
  });

  it("lists every field given, in the labels' order, and leaves out the empty ones", async () => {
    await deliver(
      lead({
        flow: "teaser",
        stage: "complete",
        phone: "",
        role: "CTO",
        consent: true,
        teamSize: "11-50",
        message: "Hello",
        change: "Fewer meetings",
        answers: { work_amount: 4, work_purpose: 7 },
        source: "linkedin",
      }),
    );
    expect(String(mail().text).split("\n")).toEqual([
      "Flow: teaser",
      "Name: Ada Lovelace",
      "Email: ada@acme.com",
      "Organization: Acme",
      "Role: CTO",
      "Agreed to be contacted: yes",
      "Stage: complete",
      "Team size: 11-50",
      "Message: Hello",
      "Hoping to change: Fewer meetings",
      "Answers:",
      "  work_amount: 4",
      "  work_purpose: 7",
      "Source: linkedin",
      "Page: /contact",
      "Submitted: 2026-12-13T10:00:00.000Z",
    ]);
  });

  it("waits for the whole intake: the teaser's email-only post sends no email, and still goes to the CRM", async () => {
    h.upsertLead.mockResolvedValue("ok");
    expect(await deliver(lead({ flow: "teaser", stage: "email" }))).toEqual({ delivered: true });
    expect(h.send).not.toHaveBeenCalled();
    expect(h.upsertLead).toHaveBeenCalledTimes(1);
  });

  it.each(["RESEND_API_KEY", "LEAD_NOTIFY_TO"])("fails, sending nothing, when notify is on and %s is missing", async (name) => {
    delete process.env[name];
    expect(await deliver(lead())).toEqual({ delivered: false });
    expect(h.send).not.toHaveBeenCalled();
    expect(errors).toHaveBeenCalledWith("[lead] notify is on but RESEND_API_KEY or LEAD_NOTIFY_TO is missing");
  });

  it("fails when Resend answers with an error", async () => {
    const error = { name: "validation_error", message: "no" };
    h.send.mockResolvedValue({ error });
    expect(await deliver(lead())).toEqual({ delivered: false });
    expect(errors).toHaveBeenCalledWith("[lead] notify failed", error);
  });

  it("fails, without throwing, when Resend throws", async () => {
    const error = new Error("network");
    h.send.mockRejectedValue(error);
    expect(await deliver(lead())).toEqual({ delivered: false });
    expect(errors).toHaveBeenCalledWith("[lead] notify threw", error);
  });
});

describe("deliver, whether notify is on", () => {
  it("is off when LEAD_NOTIFY is off, whatever the case", async () => {
    process.env.LEAD_NOTIFY = "OFF";
    vi.stubEnv("NODE_ENV", "production");
    expect(await deliver(lead())).toEqual({ delivered: true });
    expect(h.send).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("is on when LEAD_NOTIFY is on, whatever the case, outside production too", async () => {
    process.env.LEAD_NOTIFY = "On";
    await deliver(lead());
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it("unset, is on in production", async () => {
    delete process.env.LEAD_NOTIFY;
    vi.stubEnv("NODE_ENV", "production");
    await deliver(lead());
    expect(h.send).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });

  it("unset, is off outside production", async () => {
    delete process.env.LEAD_NOTIFY;
    vi.stubEnv("NODE_ENV", "development");
    await deliver(lead());
    expect(h.send).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});

describe("deliver, the CRM", () => {
  it("hands the lead to Clarify as it is", async () => {
    const given = lead({ message: "Hello" });
    await deliver(given);
    expect(h.upsertLead).toHaveBeenCalledWith(given);
  });

  it("keeps a careers note out of the CRM: the inbox only, under its own subject", async () => {
    expect(await deliver(lead({ flow: "careers", organization: undefined }))).toEqual({ delivered: true });
    expect(h.upsertLead).not.toHaveBeenCalled();
    expect(mail().subject).toBe("Careers note: careers · Ada Lovelace");
  });
});

describe("deliver, delivered", () => {
  const off = "off";
  const cases: [notify: "ok" | "failed" | "skipped", crm: "ok" | "failed" | "skipped", delivered: boolean][] = [
    ["ok", "ok", true],
    ["ok", "failed", true],
    ["ok", "skipped", true],
    ["failed", "ok", true],
    ["failed", "failed", false],
    ["failed", "skipped", false],
    ["skipped", "ok", true],
    ["skipped", "failed", false],
    ["skipped", "skipped", true],
  ];

  it.each(cases)("notify %s and the CRM %s gives delivered %s", async (notify, crm, delivered) => {
    if (notify === "skipped") process.env.LEAD_NOTIFY = off;
    if (notify === "failed") h.send.mockResolvedValue({ error: { message: "no" } });
    h.upsertLead.mockResolvedValue(crm);
    expect(await deliver(lead())).toEqual({ delivered });
  });
});
