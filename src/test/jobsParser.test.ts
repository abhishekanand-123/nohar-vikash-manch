import { describe, expect, it } from "vitest";
import {
  INITIAL_JOBS_SNAPSHOT,
  JOB_CATEGORIES,
  createJobId,
  inferJobCategory,
  inferJobRegion,
  parseSarkariHomepageHtml,
  reconstructUrlFromJobId,
} from "../lib/jobs/jobsParser";

describe("jobsParser", () => {
  it("extracts highlight cards, marquee alerts, and category items from SarkariResult HTML", () => {
    const sampleHtml = `
      <div class="job-grid">
        <div class="job-box"><a href="https://www.sarkariresult.com/2027/up-police-sub-inspector-dec26/">UP Police Sub Inspector SI Apply Online</a></div>
        <div class="job-box"><a href="https://www.sarkariresult.com/2026/ctet-september-2026/">CTET 2026 Admit Card</a></div>
      </div>
      <div id="marquee1"><marquee><a href="https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/">BPSC AEDO Online Form 2026</a></marquee></div>
      <p class="gb-headline-text"><a href="https://www.sarkariresult.com/result/">Result</a></p>
      <ul class="sarkari-quick-list">
        <li><a href="https://www.sarkariresult.com/upsc/upsc-ies-iss-2026/">UPSC IES ISS Final Result 2026</a></li>
      </ul>
      <p class="gb-headline-text"><a href="https://www.sarkariresult.com/answerkey/">Answer Key</a></p>
      <ul class="sarkari-quick-list">
        <li><a href="https://www.sarkariresult.com/2026/ssc-junior-engineer-2026/">SSC Junior Engineer JE Answer Key 2026</a></li>
      </ul>
    `;

    const parsed = parseSarkariHomepageHtml(sampleHtml);
    expect(parsed.highlights).toHaveLength(2);
    expect(parsed.highlights[0].title).toBe("UP Police Sub Inspector SI Apply Online");
    expect(parsed.marqueeAlerts).toHaveLength(1);
    expect(parsed.marqueeAlerts[0].title).toBe("BPSC AEDO Online Form 2026");
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0].category).toBe("result");
    expect(parsed.items[1].category).toBe("answerkey");
  });

  it("infers job category and Indian state/central region correctly", () => {
    expect(inferJobCategory("CTET 2026 Admit Card")).toBe("admitcard");
    expect(inferJobCategory("SSC Junior Engineer Answer Key 2026")).toBe("answerkey");
    expect(inferJobCategory("UPSC IES ISS Final Result 2026")).toBe("result");
    expect(inferJobRegion("Bihar BPSC AEDO Online Form 2026")).toBe("bihar");
    expect(inferJobRegion("UP Police Sub Inspector SI Online Form 2026")).toBe("up");
    expect(inferJobRegion("UPSC CDS I Online Form 2027")).toBe("central");
  });

  it("creates reversible slug IDs for SarkariResult URLs", () => {
    const url = "https://www.sarkariresult.com/2027/up-police-sub-inspector-dec26/";
    const id = createJobId(url);
    expect(id).toBe("2027__up-police-sub-inspector-dec26");
    expect(reconstructUrlFromJobId(id)).toBe(url);
  });

  it("populates all 9 categories in the default snapshot", () => {
    const presentCategories = new Set(INITIAL_JOBS_SNAPSHOT.items.map((item) => item.category));
    for (const cat of JOB_CATEGORIES) {
      expect(presentCategories.has(cat.id)).toBe(true);
    }
    expect(INITIAL_JOBS_SNAPSHOT.highlights.length).toBeGreaterThanOrEqual(8);
  });
});
