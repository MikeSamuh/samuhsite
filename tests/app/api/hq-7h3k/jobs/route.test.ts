import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hq-7h3k/jobs/route";
import { JOBS_TAG, getJob, openJobs, saveJob } from "@/lib/admin/jobs";
import { storeKeys } from "../../../../helpers/store";
import { STAFF, cache, itRefusesStrangers, jsonRequest, resetAdmin, signIn } from "../../_admin";

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../_admin")).cacheModule());

const post = (body: unknown) => POST(jsonRequest("/api/hq-7h3k/jobs", "POST", body));
const OPEN = { title: "Team Coach", status: "open", apply: "jobs@example.com" };

beforeEach(() => resetAdmin());

describe("POST /api/hq-7h3k/jobs", () => {
  itRefusesStrangers(() => post(OPEN));

  it("creates a posting from its title, stamped with who posted it", async () => {
    await signIn();
    const res = await post({ ...OPEN, html: "<p>About the role</p><script>bad()</script>" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.job).toMatchObject({ slug: "team-coach", title: "Team Coach", status: "open", apply: "jobs@example.com", html: "<p>About the role</p>", updatedBy: STAFF });
    expect(storeKeys()).toEqual(["job:team-coach"]);
    expect((await openJobs()).map((j) => j.slug)).toEqual(["team-coach"]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(JOBS_TAG);
  });

  it.each([
    ["the same slug", { slug: "team-coach", title: "Another" }],
    ["a slug that slugifies to it", { slug: "Team Coach", title: "Another" }],
    ["a title that slugifies to it", { title: "Team  Coach!" }],
  ])("answers 409 to %s as a posting that exists, and leaves that one alone", async (_name, body) => {
    await signIn();
    await saveJob({ title: "Team Coach", summary: "the original" }, STAFF);
    const res = await post(body);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "A posting with that address already exists" });
    expect((await getJob("team-coach"))?.summary).toBe("the original");
  });

  it.each([
    ["a blank title", { title: "  " }, "A posting needs a title."],
    ["an open posting with no way to apply", { title: "A", status: "open" }, "An open posting needs a way to apply: an email address or a link."],
    ["a way to apply that is neither an address nor an https link", { title: "A", apply: "javascript:alert(1)" }, "How to apply is an email address or an https link."],
  ])("answers 400 to %s and stores nothing", async (_name, body, message) => {
    await signIn();
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: message });
    expect(storeKeys()).toEqual([]);
  });

  // Current behaviour, reported: with no title field at all the message is
  // zod's own, not "A posting needs a title." (src/lib/admin/jobs.ts:51).
  it("answers 400 to a posting with no title field, in zod's words", async () => {
    await signIn();
    const res = await post({});
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^Invalid input/);
    expect(storeKeys()).toEqual([]);
  });

  it("answers 400 to a body that is not JSON", async () => {
    await signIn();
    const res = await post("{ not json");
    expect(res.status).toBe(400);
    expect(storeKeys()).toEqual([]);
  });
});
