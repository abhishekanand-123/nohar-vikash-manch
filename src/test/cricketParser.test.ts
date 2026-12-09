import { describe, expect, it } from "vitest";
import { parseCricbuzzCarouselHtml, parseScoreString } from "@/lib/cricket/cricbuzzParser";
import { calculateRunRate } from "@/lib/cricket/cricketApi";

const PROVIDED_CRICBUZZ_HTML = `<div class="carousal-list w-full relative overflow-scroll cbNoScrollbar wb:overflow-hidden"><div class="carousal-wrapper transition-transform flex h-fit w-full" style="transform:translate(0px)">
<div class="carousal-item min-w-fit h-full flex justify-center"><div class="mx-2 wb:mx-0"><div class="flex"><div class="shadow-sm rounded-md overflow-hidden"><a href="/live-cricket-scores/151217/aus-vs-nz-1st-test-new-zealand-tour-of-australia-2026-27" class="w-[300px] wb:w-[250px] bg-cbWhite flex flex-col p-3 gap-1" title="Australia vs New Zealand, 1st Test "><div class="flex justify-between items-center"><span class="text-xs text-cbTxtSec">1st Test • New Zealand tour of Australia, 2026-27</span><div class="bg-cbLive">Test</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div class="flex items-center gap-2"><div><img alt="australia" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776202/australia.jpg"></div><span>AUS</span></div><span>177-3</span></div><div class="flex items-center gap-4 justify-between"><div class="flex items-center gap-2"><div><img alt="new-zealand" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776333/new-zealand.jpg"></div><span>NZ</span></div><span></span></div></div><span class="text-cbLive">Day 1: 2nd Session</span></a><div class="flex"><a href="/cricket-series/11858/new-zealand-tour-of-australia-2026-27/matches" title="Schedule">Schedule</a></div></div></div></div></div>
<div class="carousal-item min-w-fit h-full flex justify-center"><div class="mx-2"><div class="flex"><div class="w-[300px] h-[174px]"><div id="taboola-mid-home-carousel-text" class="trc_related_container trc-content-sponsored"><a href="https://dasnac.com/arctaboola">The Golden Mile of Noida</a></div></div><div class="shadow-sm rounded-md overflow-hidden"><a href="/live-cricket-scores/169743/rsaw-vs-indw-one-off-test-india-women-tour-of-south-africa-2026" title="South Africa Women vs India Women, One-off Test "><div class="flex justify-between items-center"><span>One-off Test • India Women tour of South Africa, 2026</span><div class="bg-cbLive">Test</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="south-africa-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776293/south-africa-women.jpg"><span>South Africa Women</span></div><span></span></div><div class="flex items-center gap-4 justify-between"><div><img alt="india-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776182/india-women.jpg"><span>India Women</span></div><span></span></div></div><span class="text-cbPreview">Today • 1:30 PM</span></a><div><a href="/cricket-series/11784/india-women-tour-of-south-africa-2026/matches" title="Schedule">Schedule</a></div></div></div></div></div>
<div class="carousal-item min-w-fit h-full flex justify-center"><div class="mx-2"><div class="flex"><div class="shadow-sm rounded-md overflow-hidden"><a href="/live-cricket-scores/179424/pakw-vs-wiw-1st-t20i-pakistan-women-tour-of-west-indies-2026" title="Pakistan Women vs West Indies Women, 1st T20I "><div class="flex justify-between items-center"><span>1st T20I • Pakistan Women tour of West Indies, 2026</span><div class="bg-cbItmBkgDark">T20I</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="pakistan-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776311/pakistan-women.jpg"><span>PAKW</span></div><span>135-7 (20)</span></div><div class="flex items-center gap-4 justify-between"><div><img alt="west-indies-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776194/west-indies-women.jpg"><span>WIW</span></div><span>136-4 (17.1)</span></div></div><span class="text-cbComplete">West Indies Women won by 6 wkts</span></a><div><a href="/cricket-series/13603/pakistan-women-tour-of-west-indies-2026/matches" title="Schedule">Schedule</a></div></div></div></div></div>
<div class="carousal-item min-w-fit h-full flex justify-center"><div class="mx-2"><div class="flex"><div class="shadow-sm rounded-md overflow-hidden"><a href="/live-cricket-scores/148001/ban-vs-rsa-3rd-odi-bangladesh-tour-of-south-africa-2026" title="Bangladesh vs South Africa, 3rd ODI "><div class="flex justify-between items-center"><span>3rd ODI • Bangladesh tour of South Africa, 2026</span><div class="bg-cbFour">ODI</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="bangladesh" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776210/bangladesh.jpg"><span>BAN</span></div><span>271-9 (50)</span></div><div class="flex items-center gap-4 justify-between"><div><img alt="south-africa" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776287/south-africa.jpg"><span>RSA</span></div><span>274-7 (48)</span></div></div><span class="text-cbComplete">South Africa won by 3 wkts</span></a><div><a href="/cricket-match-forecast/148001/ban-vs-rsa-3rd-odi-bangladesh-tour-of-south-africa-2026" title="Forecast">Forecast</a><a href="/cricket-series/11606/bangladesh-tour-of-south-africa-2026/matches" title="Schedule">Schedule</a></div></div></div></div></div>
</div></div>`;

describe("parseCricbuzzCarouselHtml", () => {
  it("extracts live, upcoming, and completed matches while filtering Taboola ads", () => {
    const report = parseCricbuzzCarouselHtml(PROVIDED_CRICBUZZ_HTML);

    expect(report.totalCarouselItems).toBe(4);
    expect(report.ignoredAdsCount).toBe(1);
    expect(report.matches).toHaveLength(4);

    // 1. Live Test match
    const ausNz = report.matches[0];
    expect(ausNz.id).toBe("cb-151217");
    expect(ausNz.format).toBe("TEST");
    expect(ausNz.state).toBe("live");
    expect(ausNz.matchNumber).toBe("1st Test");
    expect(ausNz.seriesName).toBe("New Zealand tour of Australia, 2026-27");
    expect(ausNz.teams[0].score).toEqual({ runs: 177, wickets: 3, overs: null, raw: "177-3" });
    expect(ausNz.teams[1].score).toBeNull();
    expect(ausNz.statusText).toBe("Day 1: 2nd Session");

    // 2. Upcoming Women's Test (co-located with filtered Taboola ad)
    const rsawIndw = report.matches[1];
    expect(rsawIndw.id).toBe("cb-169743");
    expect(rsawIndw.state).toBe("upcoming");
    expect(rsawIndw.teams[0].shortName).toBe("RSAW");
    expect(rsawIndw.teams[1].shortName).toBe("INDW");

    // 3. Completed T20I
    const pakwWiw = report.matches[2];
    expect(pakwWiw.format).toBe("T20I");
    expect(pakwWiw.state).toBe("completed");
    expect(pakwWiw.teams[1].score).toEqual({ runs: 136, wickets: 4, overs: "17.1", raw: "136-4 (17.1)" });

    // 4. Completed ODI with Forecast + Schedule links
    const banRsa = report.matches[3];
    expect(banRsa.format).toBe("ODI");
    expect(banRsa.state).toBe("completed");
    expect(banRsa.forecastUrl).toContain("/cricket-match-forecast/148001");
    expect(banRsa.scheduleUrl).toContain("/cricket-series/11606");
  });

  it("handles empty or malformed HTML gracefully", () => {
    const empty = parseCricbuzzCarouselHtml("");
    expect(empty.matches).toHaveLength(0);
    expect(empty.warnings.length).toBeGreaterThan(0);

    const noMatches = parseCricbuzzCarouselHtml("<div class='carousal-item'><p>broken</p></div>");
    expect(noMatches.matches).toHaveLength(0);
    expect(noMatches.warnings.length).toBe(1);
  });
});

describe("Score & Run Rate helpers", () => {
  it("parses score strings and computes accurate cricket run rates", () => {
    expect(parseScoreString("274-7 (48)")).toEqual({
      runs: 274,
      wickets: 7,
      overs: "48",
      raw: "274-7 (48)",
    });
    expect(calculateRunRate(274, "48")).toBe("5.71");
    expect(calculateRunRate(136, "17.1")).toBe("7.92");
    expect(calculateRunRate(null, "10")).toBeNull();
  });
});
