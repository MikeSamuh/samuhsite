import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hq-7h3k/upload/route";
import { ORIGIN, itRefusesStrangers, resetAdmin, setEnv, signIn } from "../../_admin";

const blob = vi.hoisted(() => ({
  put: vi.fn<(pathname: string, body: unknown, options: Record<string, unknown>) => Promise<{ url: string }>>(),
}));

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../_admin")).cacheModule());
vi.mock("@vercel/blob", () => ({ put: blob.put }));

const MAX = 8 * 1024 * 1024;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

let dir: string;
const uploads = () => path.join(dir, "public", "uploads");
const saved = () => (fs.existsSync(uploads()) ? fs.readdirSync(uploads()) : []);

function upload(fields: Record<string, string | File>) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return POST(new Request(`${ORIGIN}/api/hq-7h3k/upload`, { method: "POST", body: form }));
}

const image = (name = "Cover Photo.PNG", type = "image/png", bytes: Uint8Array<ArrayBuffer> = PNG) => new File([bytes], name, { type });

beforeEach(() => {
  resetAdmin();
  setEnv("BLOB_READ_WRITE_TOKEN", undefined);
  setEnv("BLOB_STORE_ID", undefined);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "samuh-upload-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  blob.put.mockReset();
  blob.put.mockResolvedValue({ url: "https://blob.example.test/uploads/cover-photo-abc123.png" });
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("POST /api/hq-7h3k/upload", () => {
  itRefusesStrangers(() => upload({ file: image() }));

  it("writes nothing and sends nothing to Blob when it refuses", async () => {
    setEnv("BLOB_READ_WRITE_TOKEN", "blob-token");
    const res = await upload({ file: image() });
    expect(res.status).toBe(401);
    expect(blob.put).not.toHaveBeenCalled();
    expect(saved()).toEqual([]);
  });

  it.each([
    ["no file", {}],
    ["a file field that is text", { file: "not a file" }],
  ])("answers 400 to %s", async (_name, fields) => {
    await signIn();
    const res = await upload(fields);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "No file" });
  });

  it.each([["application/pdf"], ["text/html"], ["image/tiff"], [""]])("answers 415 to a file of type %j", async (type) => {
    await signIn();
    const res = await upload({ file: image("file.bin", type) });
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ error: "Images only: jpg, png, webp, gif, svg, avif" });
    expect(saved()).toEqual([]);
  });

  it.each([["image/jpeg"], ["image/png"], ["image/webp"], ["image/gif"], ["image/svg+xml"], ["image/avif"]])("accepts %s", async (type) => {
    await signIn();
    expect((await upload({ file: image("a.img", type) })).status).toBe(200);
  });

  it("answers 413 to an image one byte over 8 MB, and accepts one of exactly 8 MB", async () => {
    await signIn();
    const over = await upload({ file: image("big.png", "image/png", new Uint8Array(MAX + 1)) });
    expect(over.status).toBe(413);
    expect(await over.json()).toEqual({ error: "Keep images under 8 MB" });
    expect(saved()).toEqual([]);
    expect((await upload({ file: image("big.png", "image/png", new Uint8Array(MAX)) })).status).toBe(200);
  });

  describe("with no Blob store, in dev", () => {
    it("writes the file to public/uploads under a time-stamped, safe name", async () => {
      await signIn();
      const res = await upload({ file: image("Cover Photo (final).PNG") });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toMatchObject({ ok: true, where: "local" });
      expect(body.url).toMatch(/^\/uploads\/[a-z0-9]+-cover-photo-final-.png$/);
      expect(saved()).toEqual([path.basename(body.url)]);
      expect(new Uint8Array(fs.readFileSync(path.join(uploads(), path.basename(body.url))))).toEqual(PNG);
      expect(blob.put).not.toHaveBeenCalled();
    });

    it("cannot be walked out of public/uploads by the file's name", async () => {
      await signIn();
      const body = await (await upload({ file: image("../../../etc/passwd.png") })).json();
      expect(body.url).not.toContain("/..");
      expect(body.url.slice("/uploads/".length)).not.toContain("/");
      expect(saved()).toHaveLength(1);
      expect(fs.readdirSync(dir)).toEqual(["public"]);
    });

    it("calls a file whose name has no letters or digits image", async () => {
      await signIn();
      const body = await (await upload({ file: image("@@@") })).json();
      expect(body.url).toMatch(/^\/uploads\/[a-z0-9]+-image$/);
    });
  });

  describe("with no Blob store, in production", () => {
    it("answers 500 and writes nothing", async () => {
      await signIn();
      setEnv("NODE_ENV", "production");
      const res = await upload({ file: image() });
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Uploads need BLOB_READ_WRITE_TOKEN set in Vercel" });
      expect(saved()).toEqual([]);
      expect(blob.put).not.toHaveBeenCalled();
    });
  });

  describe("with a Blob store", () => {
    it.each([["BLOB_READ_WRITE_TOKEN"], ["BLOB_STORE_ID"]])("puts the file in Blob when %s is set, public, with a random suffix", async (name) => {
      await signIn();
      setEnv(name, "set");
      const file = image("Cover Photo.PNG");
      const res = await upload({ file });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, url: "https://blob.example.test/uploads/cover-photo-abc123.png", where: "blob" });
      expect(blob.put).toHaveBeenCalledOnce();
      const [pathname, body, options] = blob.put.mock.calls[0];
      expect(pathname).toBe("uploads/cover-photo.png");
      expect(body).toBeInstanceOf(File);
      expect((body as File).size).toBe(PNG.length);
      expect(options).toEqual({ access: "public", addRandomSuffix: true });
      expect(saved()).toEqual([]);
    });

    it("files it under the folder asked for when that is lowercase letters and hyphens", async () => {
      await signIn();
      setEnv("BLOB_READ_WRITE_TOKEN", "blob-token");
      await upload({ file: image("a.png"), folder: "metaphor-cards" });
      expect(blob.put.mock.calls[0][0]).toBe("metaphor-cards/a.png");
    });

    it.each([["../secrets"], ["a/b"], ["Covers"], ["covers2"], [""]])("files it under uploads when the folder asked for is %j", async (folder) => {
      await signIn();
      setEnv("BLOB_READ_WRITE_TOKEN", "blob-token");
      await upload({ file: image("a.png"), folder });
      expect(blob.put.mock.calls[0][0]).toBe("uploads/a.png");
    });
  });
});
