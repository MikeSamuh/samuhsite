import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { SITE_URL } from "@/lib/seo";

describe("robots.txt", () => {
  it("lets every crawler read the site, and keeps it out of the API and the download counter", () => {
    expect(robots().rules).toEqual([{ userAgent: "*", allow: "/", disallow: ["/api/", "/download/"] }]);
  });

  it("points at the sitemap and names the host", () => {
    expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(robots().host).toBe(SITE_URL);
  });

  it("does not name the admin's path, since robots.txt is public", () => {
    const text = JSON.stringify(robots());
    expect(text).not.toContain(ADMIN_BASE);
    expect(text).not.toContain(ADMIN_API);
    expect(text).not.toContain(ADMIN_BASE.slice(1));
  });
});
