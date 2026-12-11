import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  parseVoiceQuery,
  phoneticFold,
  scoreMatch,
  transliterateDevanagariToRoman,
} from "@/lib/voiceAssistant/textMatcher";
import {
  detectBroadCategoryIntent,
  detectComplaintCategoryHint,
  detectVoiceAction,
} from "@/lib/voiceAssistant/knowledgeBase";

vi.mock("@/integrations/supabase/client", () => {
  const makeBuilder = (rows: unknown[]) => {
    const chain: Record<string, any> = {
      select: () => chain,
      order: () => chain,
      eq: () => chain,
      limit: () => Promise.resolve({ data: rows, error: null }),
    };
    return chain;
  };

  return {
    supabase: {
      from: (table: string) => {
        switch (table) {
          case "blogs":
            return makeBuilder([
              {
                id: "blog-chhath-1",
                title: "छठ पूजा महापर्व नोहर घाट 2026",
                content: "<p>नोहर तालाब पर छठ पूजा का भव्य आयोजन और सूर्य अर्घ्य।</p>",
                image: null,
                category: "Chhath Puja",
                tags: ["chhath", "festival"],
                highlights: ["सूर्य अर्घ्य"],
                location: "Nohar",
                festival_date: "2026-11-15",
                created_at: "2026-11-01T10:00:00Z",
              },
            ]);
          case "events":
            return makeBuilder([
              {
                id: "ev-1",
                title: "रामनवमी शोभायात्रा एवं भंडारा",
                description: "लक्ष्मी नारायण आस्थान में 3 दिवसीय कार्यक्रम",
                date: "2026-04-06",
                image: null,
                created_at: "2026-03-20T10:00:00Z",
              },
            ]);
          case "members":
            return makeBuilder([
              {
                id: "mem-1",
                name: "अभिषेक आनंद",
                role: "संयोजक (Coordinator)",
                image: null,
                created_at: "2026-01-01T10:00:00Z",
              },
            ]);
          case "sports":
            return makeBuilder([
              {
                id: "sp-1",
                title: "नोहर प्रीमियर लीग क्रिकेट टूर्नामेंट",
                description: "ग्राम स्तरीय क्रिकेट मैच",
                sport_type: "Cricket",
                status: "Upcoming",
                event_date: "2026-12-20",
                image: null,
                created_at: "2026-11-10T10:00:00Z",
              },
            ]);
          default:
            return makeBuilder([]);
        }
      },
    },
  };
});

import { clearVoiceSearchCache, executeVoiceQuery } from "@/lib/voiceAssistant/supabaseSearch";

describe("Voice Assistant textMatcher", () => {
  it("transliterates Devanagari words to Romanized phonetic text", () => {
    expect(transliterateDevanagariToRoman("रामनवमी")).toContain("ram");
    expect(phoneticFold("छठ पूजा")).toBe("chat puja");
    expect(phoneticFold("शिकायत")).toBe("sikayat");
  });

  it("parses Hindi, English, and Hinglish navigation commands accurately", () => {
    const hi = parseVoiceQuery("रामनवमी पेज खोलो");
    expect(hi.hasNavVerb).toBe(true);
    expect(hi.cleaned).toBe("रामनवमी");

    const hinglish = parseVoiceQuery("khel club dikhao please");
    expect(hinglish.hasNavVerb).toBe(true);
    expect(hinglish.cleaned).toBe("khel club");

    const en = parseVoiceQuery("open village members");
    expect(en.hasNavVerb).toBe(true);
    expect(en.cleaned).toBe("members");
  });

  it("cross-matches Hindi queries against English/Hinglish records and vice versa", () => {
    const parsedEnglish = parseVoiceQuery("chhath puja");
    const hindiScore = scoreMatch(parsedEnglish, {
      primaryText: "छठ पूजा महापर्व नोहर घाट",
      secondaryText: "सूर्य अर्घ्य और सांस्कृतिक कार्यक्रम",
    });
    expect(hindiScore).toBeGreaterThan(50);

    const parsedHindi = parseVoiceQuery("क्रिकेट टूर्नामेंट");
    const englishScore = scoreMatch(parsedHindi, {
      primaryText: "Nohar Premier League Cricket Tournament",
      secondaryText: "Sports Club match",
    });
    expect(englishScore).toBeGreaterThan(40);
  });
});

describe("Voice Assistant knowledgeBase helpers", () => {
  it("detects scroll and back actions in Hindi, Hinglish, and English", () => {
    expect(detectVoiceAction(parseVoiceQuery("सबसे ऊपर जाओ"))?.type).toBe("scroll_top");
    expect(detectVoiceAction(parseVoiceQuery("scroll down"))?.type).toBe("scroll_bottom");
    expect(detectVoiceAction(parseVoiceQuery("piche jao"))?.type).toBe("go_back");
  });

  it("detects complaint category hints for /contact pre-selection", () => {
    expect(detectComplaintCategoryHint(parseVoiceQuery("सड़क और नाली की शिकायत करनी है"))).toBe("road");
    expect(detectComplaintCategoryHint(parseVoiceQuery("bijli aur pani ki samasya"))).toBe("electricity");
  });

  it("detects broad category intents", () => {
    expect(detectBroadCategoryIntent(parseVoiceQuery("गाँव के सदस्य दिखाओ"))).toBe("member");
    expect(detectBroadCategoryIntent(parseVoiceQuery("show village news"))).toBe("blog");
    expect(detectBroadCategoryIntent(parseVoiceQuery("events dikhao"))).toBe("event");
    expect(detectBroadCategoryIntent(parseVoiceQuery("complaints"))).toBe("complaint");
  });
});

describe("executeVoiceQuery with Supabase integration", () => {
  beforeEach(() => {
    clearVoiceSearchCache();
  });

  it("auto-navigates to Ramnavami page for Hindi voice command", async () => {
    const res = await executeVoiceQuery("रामनवमी खोलो");
    expect(res.intent).toBe("navigate");
    expect(res.autoNavigateTo?.url).toBe("/ramnavami");
  });

  it("searches Supabase blogs for Hinglish query 'chhath puja'", async () => {
    const res = await executeVoiceQuery("chhath puja");
    const blogHit = res.results.find((r) => r.kind === "blog");
    expect(blogHit).toBeDefined();
    expect(blogHit?.url).toBe("/festivals/chhath-puja-mahaparv-nohar-ghat-2026");
  });

  it("routes complaint voice commands to /contact with category hint", async () => {
    const res = await executeVoiceQuery("बिजली की शिकायत करनी है");
    expect(res.autoNavigateTo?.url).toBe("/contact?category=electricity");
  });

  it("surfaces members from Supabase when user asks for village members", async () => {
    const res = await executeVoiceQuery("गाँव के सदस्य दिखाओ");
    expect(res.results.some((r) => r.kind === "member" && r.title === "अभिषेक आनंद")).toBe(true);
    expect(res.autoNavigateTo?.url).toBe("/about#members");
  });
});
