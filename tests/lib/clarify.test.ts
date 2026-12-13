import { beforeEach, describe, expect, it, vi } from "vitest";
import { upsertLead } from "@/lib/clarify";
import type { Lead } from "@/lib/lead";

const KEY = "test-clarify-key";
const SLUG = "samuh test";
const BASE = `https://api.clarify.ai/v1/workspaces/${encodeURIComponent(SLUG)}`;

const lead = (over: Partial<Lead> = {}): Lead => ({
  flow: "contact",
  email: "ada@acme-corp.co.uk",
  page: "/contact",
  submittedAt: "2026-12-13T10:00:00.000Z",
  ...over,
});

type FetchArgs = [url: string, init: RequestInit];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Answers each Clarify call in turn; a call past the end fails the test. */
function clarify(...answers: (Response | Error)[]) {
  const mock = vi.fn<(...args: FetchArgs) => Promise<Response>>(async () => {
    const next = answers.shift();
    if (!next) throw new Error("an unexpected call to Clarify");
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

const sent = (mock: ReturnType<typeof clarify>, n: number) => {
  const [url, init] = mock.mock.calls[n];
  return { url, init, body: JSON.parse(String(init.body)) as Record<string, unknown> };
};

/** the text of each paragraph in a comment body */
const noteText = (body: Record<string, unknown>) =>
  (body.message as { content: { text: string }[] }[]).map((p) => p.content[0].text);

let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  process.env.CLARIFY_API_KEY = KEY;
  process.env.CLARIFY_WORKSPACE = SLUG;
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("upsertLead, configuration", () => {
  it("is skipped, with no call, when there is no API key", async () => {
    delete process.env.CLARIFY_API_KEY;
    const mock = clarify();
    expect(await upsertLead(lead())).toBe("skipped");
    expect(mock).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it("fails, with no call, when the key is set and the workspace slug is not", async () => {
    delete process.env.CLARIFY_WORKSPACE;
    const mock = clarify();
    expect(await upsertLead(lead())).toBe("failed");
    expect(mock).not.toHaveBeenCalled();
    expect(errors).toHaveBeenCalledTimes(1);
    expect(String(errors.mock.calls[0][0])).toContain("CLARIFY_WORKSPACE");
  });
});

describe("upsertLead, a work address", () => {
  it("makes three POSTs: the company, the person, the note", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    expect(await upsertLead(lead({ name: "Ada Lovelace", role: "CTO", organization: "Acme Corporation" }))).toBe("ok");
    expect(mock).toHaveBeenCalledTimes(3);
    expect(mock.mock.calls.map(([url]) => url)).toEqual([
      `${BASE}/objects/company/records`,
      `${BASE}/objects/person/records`,
      `${BASE}/comments`,
    ]);
  });

  it("sends the key in the authorization header, as JSON, with a timeout", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead());
    for (const [, init] of mock.mock.calls) {
      expect(init.method).toBe("POST");
      expect(init.headers).toEqual({
        authorization: `api-key ${KEY}`,
        "content-type": "application/json",
        accept: "application/json",
      });
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("puts the workspace slug in the URL, encoded", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead());
    expect(sent(mock, 0).url).toContain("/workspaces/samuh%20test/");
  });

  it("upserts the company on its domain, under the name the form gave", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead({ organization: "Acme Corporation" }));
    expect(sent(mock, 0).body).toEqual({
      match_on: "domains",
      data: { type: "company", attributes: { name: "Acme Corporation", domains: { items: ["acme-corp.co.uk"] } } },
    });
  });

  it("names the company from the domain when the form gave none", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead());
    const data = sent(mock, 0).body.data as { attributes: { name: string } };
    expect(data.attributes.name).toBe("Acme Corp");
  });

  it("upserts the person on the email, trimmed and lowercased, linked to the company", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead({ email: "  Ada@Acme-Corp.CO.UK ", name: "  Ada   King Lovelace ", role: "CTO" }));
    expect(sent(mock, 0).body.data).toMatchObject({ attributes: { domains: { items: ["acme-corp.co.uk"] } } });
    expect(sent(mock, 1).body).toEqual({
      match_on: "email_addresses",
      data: {
        type: "person",
        attributes: {
          email_addresses: { items: ["ada@acme-corp.co.uk"] },
          name: { first_name: "Ada", last_name: "King Lovelace" },
          job_title: "CTO",
          company_id: "co_1",
        },
      },
    });
  });

  it("sends a first name alone when the name is one word", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead({ name: "Ada" }));
    const data = sent(mock, 1).body.data as { attributes: Record<string, unknown> };
    expect(data.attributes.name).toEqual({ first_name: "Ada" });
  });

  it("sends no name and no job title when the form gave neither", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead({ name: "   " }));
    const data = sent(mock, 1).body.data as { attributes: Record<string, unknown> };
    expect(Object.keys(data.attributes).sort()).toEqual(["company_id", "email_addresses"]);
  });

  it("still sends the person, without a company, when the company call fails", async () => {
    const mock = clarify(json({ error: "nope" }, 500), json({ data: { id: "pe_1" } }), json({}));
    expect(await upsertLead(lead())).toBe("ok");
    const data = sent(mock, 1).body.data as { attributes: Record<string, unknown> };
    expect(data.attributes).not.toHaveProperty("company_id");
    expect(errors).toHaveBeenCalledTimes(1);
    expect(errors.mock.calls[0]).toEqual(["[lead] clarify company upsert failed", 500, JSON.stringify({ error: "nope" })]);
  });

  it("links no company when the company answer carries no id, or is not JSON", async () => {
    for (const answer of [json({ data: {} }), json({ data: { id: 7 } }), new Response("<html>", { status: 200 })]) {
      const mock = clarify(answer, json({ data: { id: "pe_1" } }), json({}));
      expect(await upsertLead(lead())).toBe("ok");
      const data = sent(mock, 1).body.data as { attributes: Record<string, unknown> };
      expect(data.attributes).not.toHaveProperty("company_id");
    }
  });
});

describe("upsertLead, a personal address", () => {
  it("makes no company: the person and the note only", async () => {
    const mock = clarify(json({ data: { id: "pe_1" } }), json({}));
    expect(await upsertLead(lead({ email: "ada@gmail.com", organization: "Acme" }))).toBe("ok");
    expect(mock.mock.calls.map(([url]) => url)).toEqual([`${BASE}/objects/person/records`, `${BASE}/comments`]);
    const data = sent(mock, 0).body.data as { attributes: Record<string, unknown> };
    expect(data.attributes).not.toHaveProperty("company_id");
  });

  it("treats an address with no domain the same way", async () => {
    const mock = clarify(json({ data: { id: "pe_1" } }), json({}));
    expect(await upsertLead(lead({ email: "ada" }))).toBe("ok");
    expect(sent(mock, 0).url).toBe(`${BASE}/objects/person/records`);
  });
});

describe("upsertLead, the person call", () => {
  it("fails, with no note, when Clarify refuses the person", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({ message: "bad" }, 422));
    expect(await upsertLead(lead())).toBe("failed");
    expect(mock).toHaveBeenCalledTimes(2);
    expect(errors.mock.calls[0]).toEqual(["[lead] clarify person upsert failed", 422, JSON.stringify({ message: "bad" })]);
  });

  it("is ok, with no note, when the person answer carries no id", async () => {
    const mock = clarify(json({ data: { id: "co_1" } }), json({}));
    expect(await upsertLead(lead())).toBe("ok");
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("fails when the network throws", async () => {
    clarify(new Error("socket hang up"));
    expect(await upsertLead(lead())).toBe("failed");
    expect(errors.mock.calls[0][0]).toBe("[lead] clarify threw");
  });

  it("logs no more than 300 characters of a refusal", async () => {
    clarify(json({ data: { id: "co_1" } }), json({ message: "x".repeat(1000) }, 400));
    await upsertLead(lead());
    expect(String(errors.mock.calls[0][2])).toHaveLength(300);
  });
});

describe("upsertLead, the note", () => {
  it("is a comment on the person, one paragraph per line, numbered from 1", async () => {
    const mock = clarify(json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead({ email: "ada@gmail.com", message: "Hello" }));
    const { body } = sent(mock, 1);
    expect(body.entity).toBe("person");
    expect(body.owner_id).toBe("pe_1");
    expect(body.message).toEqual([
      { id: "1", type: "paragraph", children: [], content: [{ type: "text", text: "Website lead: contact. Page /contact, 2026-12-13T10:00:00.000Z.", styles: {} }] },
      { id: "2", type: "paragraph", children: [], content: [{ type: "text", text: "Message: Hello", styles: {} }] },
    ]);
  });

  it("carries everything the form knew that has no field of its own, in order", async () => {
    const mock = clarify(json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(
      lead({
        email: "ada@gmail.com",
        flow: "teaser",
        stage: "complete",
        page: "/teamq",
        phone: "+1 555 0100",
        reason: "partnership",
        need: "a sprint",
        interest: "a Supported sprint",
        consent: true,
        teamSize: "11-50",
        tier: "guided",
        intent: "teamq",
        pick: "Guided",
        change: "Fewer meetings",
        message: "Hello",
        answers: { work_amount: 4, work_purpose: 7 },
        source: "linkedin",
        medium: "social",
        campaign: "launch",
      }),
    );
    expect(noteText(sent(mock, 1).body)).toEqual([
      "Website lead: teaser, complete. Page /teamq, 2026-12-13T10:00:00.000Z.",
      "Phone: +1 555 0100",
      "Reason: partnership",
      "Looking for: a sprint",
      "Interested in: a Supported sprint",
      "Agreed to be contacted by email and phone.",
      "Team size: 11-50",
      "Tier: guided",
      "Door: teamq",
      "Picked: Guided",
      "Hoping to change: Fewer meetings",
      "Message: Hello",
      "Answers: work_amount 4, work_purpose 7",
      "Campaign: source linkedin, medium social, campaign launch",
    ]);
  });

  it("names only the campaign parts that were given, and leaves consent out unless it was given", async () => {
    const mock = clarify(json({ data: { id: "pe_1" } }), json({}));
    await upsertLead(lead({ email: "ada@gmail.com", medium: "email", consent: false }));
    expect(noteText(sent(mock, 1).body)).toEqual([
      "Website lead: contact. Page /contact, 2026-12-13T10:00:00.000Z.",
      "Campaign: medium email",
    ]);
  });

  it("is not written for the teaser's email-only post: the person and nothing more", async () => {
    const mock = clarify(json({ data: { id: "pe_1" } }));
    expect(await upsertLead(lead({ email: "ada@gmail.com", flow: "teaser", stage: "email" }))).toBe("ok");
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("failing does not fail the lead: the person is in", async () => {
    clarify(json({ data: { id: "pe_1" } }), json({ message: "no" }, 500));
    expect(await upsertLead(lead({ email: "ada@gmail.com" }))).toBe("ok");
    expect(errors.mock.calls[0]).toEqual(["[lead] clarify comment failed", 500, JSON.stringify({ message: "no" })]);
  });
});
