import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/teaser/route";
import { BASELINE, FACTORS } from "@/components/teamq-teaser/model";
import { score } from "@/lib/teaser/score";
import { jsonRequest } from "../_admin";

const post = (body: unknown) => POST(jsonRequest("/api/teaser", "POST", body));

describe("POST /api/teaser", () => {
  it("scores the baseline as score() does", async () => {
    const res = await post({ values: BASELINE });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, ...score(BASELINE) });
  });

  it("scores a moved slider as score() does, and differently from the baseline", async () => {
    const top = Object.fromEntries(FACTORS.map((f) => [f.id, f.max]));
    const body = await (await post({ values: top })).json();
    expect(body).toEqual({ ok: true, ...score(top) });
    expect(body.mhq).not.toBe(score(BASELINE).mhq);
  });

  it("sends back the two figures and nothing of the model", async () => {
    const body = await (await post({ values: BASELINE })).json();
    expect(Object.keys(body).sort()).toEqual(["days", "mhq", "ok"]);
  });

  it("answers 400 to a body that is not JSON", async () => {
    const res = await post("{ not json");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
  });

  it.each([
    ["no values", {}],
    ["values that are not an object", { values: 5 }],
    ["a missing factor", { values: Object.fromEntries(FACTORS.slice(1).map((f) => [f.id, BASELINE[f.id]])) }],
    ["a factor below its minimum", { values: { ...BASELINE, [FACTORS[0].id]: FACTORS[0].min - 1 } }],
    ["a factor above its maximum", { values: { ...BASELINE, [FACTORS[0].id]: FACTORS[0].max + 1 } }],
    ["a factor that is not a number", { values: { ...BASELINE, [FACTORS[0].id]: "5" } }],
  ])("answers 400 to %s", async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
  });
});
