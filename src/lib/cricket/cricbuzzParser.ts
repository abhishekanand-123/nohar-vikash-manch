import {
  CricketInningsScore,
  CricketMatch,
  CricketMatchFormat,
  CricketMatchState,
  HtmlParseReport,
} from "./types";

const COUNTRY_FLAG_MAP: Record<string, string> = {
  australia: "au",
  aus: "au",
  "new zealand": "nz",
  "new-zealand": "nz",
  nz: "nz",
  india: "in",
  ind: "in",
  "india women": "in",
  "india-women": "in",
  indw: "in",
  "south africa": "za",
  "south-africa": "za",
  rsa: "za",
  "south africa women": "za",
  "south-africa-women": "za",
  rsaw: "za",
  pakistan: "pk",
  pak: "pk",
  "pakistan women": "pk",
  "pakistan-women": "pk",
  pakw: "pk",
  "west indies": "bb",
  "west-indies": "bb",
  "west indies women": "bb",
  "west-indies-women": "bb",
  wiw: "bb",
  bangladesh: "bd",
  ban: "bd",
  "bangladesh women": "bd",
  "bangladesh-women": "bd",
  banw: "bd",
  england: "gb-eng",
  eng: "gb-eng",
  "sri lanka": "lk",
  sl: "lk",
  afghanistan: "af",
  afg: "af",
  ireland: "ie",
  ire: "ie",
  zimbabwe: "zw",
  zim: "zw",
  scotland: "gb-sct",
  netherlands: "nl",
  nepal: "np",
  uae: "ae",
  canada: "ca",
  italy: "it",
  uganda: "ug",
};

export function resolveFlagUrl(teamNameOrSlug: string, existingUrl?: string | null): string | null {
  if (existingUrl && existingUrl.startsWith("http")) {
    return existingUrl;
  }
  const key = teamNameOrSlug.toLowerCase().replace(/cricket/g, "").trim();
  const code = COUNTRY_FLAG_MAP[key];
  if (code) {
    return `https://flagcdn.com/w80/${code}.png`;
  }
  return existingUrl || null;
}

export function deriveShortName(name: string): string {
  const cleaned = name.replace(/cricket/gi, "").trim();
  const upperMap: Record<string, string> = {
    australia: "AUS",
    "new zealand": "NZ",
    india: "IND",
    "south africa": "RSA",
    pakistan: "PAK",
    "west indies": "WI",
    bangladesh: "BAN",
    england: "ENG",
    "sri lanka": "SL",
    afghanistan: "AFG",
    "south africa women": "RSAW",
    "india women": "INDW",
    "pakistan women": "PAKW",
    "west indies women": "WIW",
    "new zealand women": "NZW",
    "bangladesh women": "BANW",
    "sharjah warriorz": "SW",
    "abu dhabi knight riders": "ADKR",
    "gulf giants": "GG",
    "mi emirates": "MIE",
    "dubai capitals": "DC",
    "desert vipers": "DV",
  };
  const found = upperMap[cleaned.toLowerCase()];
  if (found) return found;

  if (cleaned.length <= 5 && cleaned === cleaned.toUpperCase()) return cleaned;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Parses score strings like "177-3", "135-7 (20)", "274/7 (48)", "136-4 (17.1)"
 */
export function parseScoreString(raw?: string | null): CricketInningsScore | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(\d+)(?:[-/](\d+))?(?:\s*\(([\d.]+)\s*(?:ov(?:ers?)?)?\))?/i);
  if (!match) {
    return { runs: null, wickets: null, overs: null, raw: trimmed };
  }

  return {
    runs: Number(match[1]),
    wickets: match[2] !== undefined ? Number(match[2]) : null,
    overs: match[3] ?? null,
    raw: trimmed,
  };
}

export function normalizeFormat(raw?: string | null): CricketMatchFormat {
  const f = (raw ?? "").trim().toUpperCase();
  if (f.includes("TEST")) return "TEST";
  if (f.includes("T20I")) return "T20I";
  if (f.includes("T20")) return "T20";
  if (f.includes("ODI") || f.includes("ONE DAY")) return "ODI";
  if (f.includes("LOCAL")) return "LOCAL";
  return "CRICKET";
}

function classifyHtmlMatchState(statusText: string, statusClassName: string, hasScores: boolean): CricketMatchState {
  const lower = statusText.toLowerCase();
  const cls = statusClassName.toLowerCase();

  if (
    cls.includes("cbcomplete") ||
    /\b(won by|match tied|no result|abandoned|drawn|draw)\b/.test(lower)
  ) {
    return "completed";
  }

  if (
    cls.includes("cblive") ||
    /\b(session|stumps|lunch|tea|innings break|opt to|need \d+ run|trail by|lead by|day \d+)\b/.test(lower)
  ) {
    return "live";
  }

  if (
    cls.includes("cbpreview") ||
    /\b(today|tomorrow|pm|am|gmt|ist|starts at|upcoming)\b/.test(lower) ||
    !hasScores
  ) {
    return "upcoming";
  }

  return hasScores ? "live" : "upcoming";
}

/**
 * Parses Cricbuzz-style `.carousal-item` HTML markup into structured CricketMatch objects,
 * automatically ignoring sponsored Taboola/ad blocks and gracefully handling missing fields.
 */
export function parseCricbuzzCarouselHtml(html: string): HtmlParseReport {
  const warnings: string[] = [];
  if (!html || !html.trim()) {
    return {
      matches: [],
      totalCarouselItems: 0,
      ignoredAdsCount: 0,
      warnings: ["No HTML input provided."],
    };
  }

  if (typeof DOMParser === "undefined") {
    return {
      matches: [],
      totalCarouselItems: 0,
      ignoredAdsCount: 0,
      warnings: ["DOMParser is unavailable in this environment."],
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const items = Array.from(doc.querySelectorAll(".carousal-item"));

  const matches: CricketMatch[] = [];
  let ignoredAdsCount = 0;

  items.forEach((item, idx) => {
    // Check if an item contains a Taboola / sponsored block alongside or instead of a match
    const adBlocks = item.querySelectorAll(
      "[id^='taboola'], .trc_related_container, .trc-content-sponsored, [data-item-syndicated='true']"
    );
    if (adBlocks.length > 0) {
      ignoredAdsCount += adBlocks.length;
    }

    // Find all match card links inside this carousel item
    const cardContainers = Array.from(item.querySelectorAll(".shadow-sm.rounded-md")).filter(
      (card) => !card.closest("[id^='taboola'], .trc_related_container, .trc-content-sponsored")
    );

    // Fallback if .shadow-sm.rounded-md wrapper isn't present, look directly for match anchor
    const matchAnchors =
      cardContainers.length > 0
        ? cardContainers
            .map((card) => ({
              card,
              anchor: card.querySelector("a[href*='/live-cricket-scores/']") as HTMLAnchorElement | null,
            }))
            .filter((entry): entry is { card: Element; anchor: HTMLAnchorElement } => Boolean(entry.anchor))
        : Array.from(item.querySelectorAll("a[href*='/live-cricket-scores/']")).map((anchor) => ({
            card: anchor.parentElement ?? item,
            anchor: anchor as HTMLAnchorElement,
          }));

    if (matchAnchors.length === 0) {
      if (adBlocks.length === 0) {
        warnings.push(`Carousel item #${idx + 1} did not contain a recognizable match card.`);
      }
      return;
    }

    for (const { card, anchor } of matchAnchors) {
      const href = anchor.getAttribute("href") ?? "";
      const idMatch = href.match(/\/live-cricket-scores\/(\d+)/);
      const matchId = idMatch?.[1] ?? `html-${idx + 1}-${matches.length + 1}`;
      const titleAttr = (anchor.getAttribute("title") ?? "").trim();

      // Header row: series label + format badge
      const headerRow = anchor.firstElementChild;
      const headerLabel = headerRow?.querySelector("span")?.textContent?.trim() ?? "";
      const formatBadgeText = headerRow?.querySelector("div")?.textContent?.trim() ?? "";

      const [matchNumberRaw, seriesRaw] = headerLabel.split("•").map((s) => s.trim());
      const matchNumber = seriesRaw ? matchNumberRaw : undefined;
      const seriesName = seriesRaw || matchNumberRaw || titleAttr || "Cricket Series";

      // Team rows container (second child of anchor)
      const teamsContainer = anchor.children[1];
      const teamRows = teamsContainer ? Array.from(teamsContainer.children) : [];

      if (teamRows.length < 2) {
        warnings.push(`Match ${matchId}: incomplete team rows.`);
        continue;
      }

      const parsedTeams = teamRows.slice(0, 2).map((row, teamIdx) => {
        const img = row.querySelector("img");
        const flagSrc = img?.getAttribute("src") || null;
        const altSlug = img?.getAttribute("alt") || "";

        // Team name spans are inside the nested left flex container
        const leftBlock = row.firstElementChild;
        const nameSpans = leftBlock ? Array.from(leftBlock.querySelectorAll("span")) : [];
        const teamName =
          nameSpans.map((s) => s.textContent?.trim()).find(Boolean) ||
          altSlug.replace(/-/g, " ") ||
          `Team ${teamIdx + 1}`;

        // Score span is the last direct child of the team row
        const scoreEl = row.lastElementChild;
        const rawScore = scoreEl && scoreEl !== leftBlock ? scoreEl.textContent?.trim() ?? "" : "";

        return {
          name: teamName,
          shortName: deriveShortName(teamName),
          flagUrl: resolveFlagUrl(altSlug || teamName, flagSrc),
          score: parseScoreString(rawScore),
        };
      });

      // Status span (last direct child of anchor)
      const statusEl = anchor.lastElementChild;
      const statusText = statusEl?.textContent?.trim() || "Match update pending";
      const statusClassName = statusEl?.getAttribute("class") || "";

      const hasScores = Boolean(parsedTeams[0].score?.raw || parsedTeams[1].score?.raw);
      const state = classifyHtmlMatchState(statusText, statusClassName, hasScores);

      // Footer action links (Schedule, Forecast)
      const scheduleAnchor = card.querySelector("a[title='Schedule'], a[href*='/matches']") as HTMLAnchorElement | null;
      const forecastAnchor = card.querySelector("a[title='Forecast'], a[href*='forecast']") as HTMLAnchorElement | null;

      matches.push({
        id: `cb-${matchId}`,
        source: "html-parser",
        matchNumber,
        seriesName,
        title: titleAttr || `${parsedTeams[0].name} vs ${parsedTeams[1].name}`,
        format: normalizeFormat(formatBadgeText || matchNumber),
        state,
        statusText,
        teams: [parsedTeams[0], parsedTeams[1]],
        resultSummary: state === "completed" ? statusText : null,
        scheduleUrl: scheduleAnchor?.getAttribute("href") || null,
        forecastUrl: forecastAnchor?.getAttribute("href") || null,
        externalUrl: href || null,
      });
    }
  });

  return {
    matches,
    totalCarouselItems: items.length,
    ignoredAdsCount,
    warnings,
  };
}
