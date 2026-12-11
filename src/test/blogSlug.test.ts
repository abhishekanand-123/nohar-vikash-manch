import { describe, expect, it } from "vitest";
import { createBlogSlug, findBlogBySlugOrId, getBlogPath, getBlogSlug, isUuid } from "@/lib/blogSlug";

describe("blogSlug", () => {
  it("converts Hindi Devanagari titles into readable SEO slugs", () => {
    const title = "छठ पूजा: बिहार का प्रसिद्ध लोक आस्था का महापर्व";
    expect(createBlogSlug(title, "9960a3e3-e2be-41e2-a7d7-8eb89582cd7e")).toBe(
      "chhath-puja-bihar-ka-prasiddh-lok-astha-ka-mahaparv"
    );
  });

  it("handles English and mixed Hindi-English titles cleanly", () => {
    expect(createBlogSlug("Nohar Cricket Tournament 2026 — Final Results!")).toBe(
      "nohar-cricket-tournament-2026-final-results"
    );
    expect(createBlogSlug("रामनवमी Mahotsav 2026: लक्ष्मी नारायण आस्थान")).toBe(
      "ramanavami-mahotsav-2026-lakshmi-narayan-asthan"
    );
  });

  it("falls back to short ID only when title has no alphanumeric content", () => {
    expect(createBlogSlug("🙏🌸", "9960a3e3-e2be-41e2-a7d7-8eb89582cd7e")).toBe("post-9960a3e3");
  });

  it("keeps unique titles free of random IDs and disambiguates duplicate titles", () => {
    const posts = [
      { id: "11111111-1111-1111-1111-111111111111", title: "होली मिलन समारोह" },
      { id: "22222222-2222-2222-2222-222222222222", title: "होली मिलन समारोह" },
      { id: "33333333-3333-3333-3333-333333333333", title: "दुर्गा पूजा महोत्सव" },
    ];

    expect(getBlogPath(posts[0], posts)).toBe("/festivals/holi-milan-samaroh");
    expect(getBlogPath(posts[1], posts)).toBe("/festivals/holi-milan-samaroh--222222");
    expect(getBlogPath(posts[2], posts)).toBe("/festivals/durga-puja-mahotsav");

    expect(findBlogBySlugOrId(posts, "holi-milan-samaroh")?.id).toBe(posts[0].id);
    expect(findBlogBySlugOrId(posts, "holi-milan-samaroh--222222")?.id).toBe(posts[1].id);
    expect(findBlogBySlugOrId(posts, posts[2].id)?.id).toBe(posts[2].id);
  });

  it("identifies UUID route params accurately", () => {
    expect(isUuid("9960a3e3-e2be-41e2-a7d7-8eb89582cd7e")).toBe(true);
    expect(isUuid("chhath-puja-bihar-ka-prasiddh-lok-astha-ka-mahaparv")).toBe(false);
    expect(getBlogSlug({ id: "abc", title: "Nohar Village News" })).toBe("nohar-village-news");
  });
});
