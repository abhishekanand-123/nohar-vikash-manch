// Permitted Public Cricket Data Service
// Strictly respects robots.txt and website terms:
// 1. ESPN Live Cricket Scoreboard (https://www.espn.com/cricket/scores — permitted by www.espn.com/robots.txt)
// 2. TheSportsDB Free Public API (key=123, robots.txt: User-agent: * Allow: /)
// 3. BBC Sport Cricket RSS (https://feeds.bbci.co.uk/sport/cricket/rss.xml)

const ESPN_SCORES_URL = "https://www.espn.com/cricket/scores";
const ESPN_BASE_URL = "https://www.espn.com";
const SPORTSDB_BASE = "https://www.thesportsdb.com/api/v1/json/123";
const BBC_CRICKET_RSS = "https://feeds.bbci.co.uk/sport/cricket/rss.xml";

const CACHE_TTL_MS = 15_000; // 15s live refresh cache (matches Cricbuzz-like live updates)
const MIN_FORCE_REFRESH_GAP_MS = 5_000;
const SPORTSDB_CACHE_TTL_MS = 120_000; // Keep TheSportsDB polite (2 min cache)

let feedCache = null;
let sportsDbCache = null;
const teamProfileCache = new Map();

const COUNTRY_FLAG_MAP = {
  australia: "au",
  "new zealand": "nz",
  india: "in",
  "south africa": "za",
  pakistan: "pk",
  "west indies": "bb",
  bangladesh: "bd",
  england: "gb-eng",
  "sri lanka": "lk",
  afghanistan: "af",
  ireland: "ie",
  zimbabwe: "zw",
  scotland: "gb-sct",
  netherlands: "nl",
  nepal: "np",
  uae: "ae",
  canada: "ca",
  italy: "it",
  uganda: "ug",
  bahrain: "bh",
  thailand: "th",
  maldives: "mv",
  singapore: "sg",
  uzbekistan: "uz",
  jersey: "je",
};

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanTeamDisplayName(raw) {
  return decodeHtmlEntities(raw)
    .replace(/\s+Cricket$/i, "")
    .trim() || "TBA";
}

function deriveShortName(name) {
  const cleaned = cleanTeamDisplayName(name);
  const map = {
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
  const key = cleaned.toLowerCase();
  if (map[key]) return map[key];
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function resolveTeamFlag(teamName, badgeUrl) {
  const key = cleanTeamDisplayName(teamName)
    .toLowerCase()
    .replace(/\s+(women|under-19s|a)$/i, "")
    .trim();
  const code = COUNTRY_FLAG_MAP[key];
  if (code) return `https://flagcdn.com/w80/${code}.png`;
  if (badgeUrl && typeof badgeUrl === "string" && badgeUrl.startsWith("http")) {
    return badgeUrl;
  }
  return null;
}

function inferCategory(series = "", title = "") {
  const combined = `${series} ${title}`.toLowerCase();
  if (combined.includes("women") || combined.includes("wbbl")) return "women";
  if (
    combined.includes("ilt20") ||
    combined.includes("international league t20") ||
    combined.includes("big bash") ||
    combined.includes("premier league") ||
    combined.includes("super 90") ||
    combined.includes("softball cricket league") ||
    combined.includes("ipl")
  ) {
    return "league";
  }
  if (
    combined.includes("plunket") ||
    combined.includes("quaid-e-azam") ||
    combined.includes("sheffield") ||
    combined.includes("csa ") ||
    combined.includes("vijay hazare") ||
    combined.includes("province") ||
    combined.includes("region") ||
    combined.includes("division")
  ) {
    return "domestic";
  }
  return "international";
}

function inferFormat(text = "") {
  const combined = String(text).toLowerCase();
  if (combined.includes("world test") || /\btest\b/.test(combined) || combined.includes("plunket shield") || combined.includes("quaid-e-azam") || combined.includes("first-class")) {
    return "TEST";
  }
  if (combined.includes("twenty20 international") || /\bt20i\b/.test(combined)) return "T20I";
  if (combined.includes("t20") || combined.includes("big bash") || combined.includes("premier league") || combined.includes("ilt20") || combined.includes("international league t20")) {
    return "T20";
  }
  if (combined.includes("one day") || /\bodi\b/.test(combined) || combined.includes("world cup qualifier") || combined.includes("50 ov")) {
    return "ODI";
  }
  return "CRICKET";
}

/**
 * Parses ESPN score strings like:
 * - "205/3 * (55 ov)"
 * - "0/0 * (0.1/50 ov, target 234)"
 * - "158 & 205"
 * - "285 & 82/3 (17.1 ov, target 79)"
 * - "233"
 */
function parseEspnScoreText(rawText) {
  const raw = decodeHtmlEntities(String(rawText || "").replace(/<[^>]+>/g, " "));
  if (!raw) return null;

  const isBatting = raw.includes("*");
  const segments = raw.split("&").map((s) => s.trim()).filter(Boolean);
  const latest = segments[segments.length - 1] || raw;

  const runsMatch = latest.match(/(\d+)(?:\s*[-/]\s*(\d+))?/);
  const oversMatch = raw.match(/\(([\d.]+)(?:\s*\/\s*\d+)?\s*ov/i);

  return {
    runs: runsMatch ? Number(runsMatch[1]) : null,
    wickets: runsMatch && runsMatch[2] !== undefined ? Number(runsMatch[2]) : null,
    overs: oversMatch ? oversMatch[1] : null,
    raw,
    isBatting,
  };
}

function parseEspnOverview(overviewText) {
  const overview = decodeHtmlEntities(overviewText);
  if (!overview) return { matchNumber: undefined, venue: null, dateLabel: null };

  const atMatch = overview.match(/^(.*?)\s+at\s+([^,]+)(?:,\s*(.*))?$/i);
  if (atMatch) {
    return {
      matchNumber: atMatch[1].replace(/,\s*$/, "").trim() || undefined,
      venue: atMatch[2].trim() || null,
      dateLabel: atMatch[3]?.trim() || null,
    };
  }

  return {
    matchNumber: overview.split(",")[0]?.trim() || undefined,
    venue: null,
    dateLabel: null,
  };
}

function parseEspnScoresHtml(html) {
  const matches = [];
  const seenIds = new Set();
  const collections = String(html || "").split('<div class="scoreCollection ');

  for (let ci = 1; ci < collections.length; ci++) {
    const col = collections[ci];
    const seriesName = decodeHtmlEntities(
      col.match(/scoreEvent__title[^>]*>([\s\S]*?)<\/a>/i)?.[1]?.replace(/<[^>]+>/g, "") || "International Cricket"
    );

    const cards = col.split('<div class="cscore ');
    for (let i = 1; i < cards.length; i++) {
      const c = cards[i];
      const classHeader = c.split('"')[0] || "";
      const linkMatch = c.match(/href="(\/cricket\/series\/[^"]*?\/game\/(\d+)\/[^"]*)"/i);
      const espnPath = linkMatch?.[1] || null;
      const gameId = linkMatch?.[2] || `${ci}-${i}`;

      if (seenIds.has(gameId)) continue;
      seenIds.add(gameId);

      const badgeText = decodeHtmlEntities(c.match(/cscore_date[^>]*>([^<]+)</i)?.[1] || "");
      const overviewRaw = c.match(/cscore_info-overview[^>]*>([^<]+)</i)?.[1] || "";
      const { matchNumber, venue, dateLabel } = parseEspnOverview(overviewRaw);

      const competitorItems = [...c.matchAll(/<li class="cscore_item[\s\S]*?<\/li>/gi)].map((m) => m[0]);
      if (competitorItems.length < 2) continue;

      const teams = competitorItems.slice(0, 2).map((li, tIdx) => {
        const longName = cleanTeamDisplayName(li.match(/cscore_name--long[^>]*>([^<]+)</i)?.[1] || `Team ${tIdx + 1}`);
        const abbrev = decodeHtmlEntities(li.match(/cscore_name--abbrev[^>]*>([^<]+)</i)?.[1] || "") || deriveShortName(longName);
        const logoSrc =
          li.match(/cscore_image[^>]*data-src="([^"]+)"/i)?.[1] ||
          li.match(/cscore_image[^>]*src="([^"]+)"/i)?.[1] ||
          null;
        const decodedLogo = logoSrc ? decodeHtmlEntities(logoSrc).replace(/&w=35&h=35|&h=35&w=35/i, "&h=80&w=80") : null;
        const scoreInner = li.match(/<div class="cscore_score[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "";
        const score = parseEspnScoreText(scoreInner);

        return {
          name: longName,
          shortName: abbrev,
          flagUrl: resolveTeamFlag(longName, decodedLogo),
          score,
        };
      });

      const notes = decodeHtmlEntities(c.match(/cscore_notes_game[^>]*>([\s\S]*?)<\/span>/i)?.[1]?.replace(/<[^>]+>/g, "") || "");

      let state = "upcoming";
      if (classHeader.includes("cscore--live")) {
        state = "live";
      } else if (classHeader.includes("cscore--final")) {
        state = "completed";
      } else if (classHeader.includes("cscore--pregame")) {
        state = "upcoming";
      }

      const statusParts = [];
      if (badgeText && badgeText !== "LIVE" && badgeText !== "RESULT") {
        statusParts.push(badgeText);
      } else if (state === "live" && badgeText === "LIVE") {
        statusParts.push("LIVE");
      }
      if (notes) {
        statusParts.push(notes);
      }
      const statusText = statusParts.join(" • ") || (state === "upcoming" ? "Scheduled" : "Match update");

      const format = inferFormat(`${seriesName} ${matchNumber || ""} ${teams[0].score?.raw || ""} ${teams[1].score?.raw || ""}`);
      const category = inferCategory(seriesName, `${teams[0].name} ${teams[1].name}`);

      matches.push({
        id: `espn-${gameId}`,
        source: "espn-live",
        matchNumber,
        seriesName,
        title: `${teams[0].name} vs ${teams[1].name}`,
        format,
        category,
        state,
        statusText,
        dateISO: dateLabel || null,
        venue,
        teams: [teams[0], teams[1]],
        resultSummary: notes || null,
        tossInfo: /won toss/i.test(notes) ? notes : null,
        externalUrl: espnPath ? `${ESPN_BASE_URL}${espnPath}` : ESPN_SCORES_URL,
      });
    }
  }

  return matches;
}

function extractInningsFromResult(resultText, teamName, fallbackIntScore) {
  const cleanName = cleanTeamDisplayName(teamName);
  const result = String(resultText || "");
  if (result) {
    const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const teamLineRegex = new RegExp(
      `${escaped}[^.\\n]{0,40}?(\\d{1,3})\\s*(?:[-/]\\s*(\\d{1,2}))?(?:\\s*\\((\\d+(?:\\.\\d+)?)\\s*(?:ov(?:ers?)?)?\\))?`,
      "i"
    );
    const m = result.match(teamLineRegex);
    if (m && m[1]) {
      const runs = Number(m[1]);
      const wickets = m[2] !== undefined ? Number(m[2]) : null;
      const overs = m[3] ?? null;
      const raw = `${runs}${wickets !== null ? `-${wickets}` : ""}${overs ? ` (${overs})` : ""}`;
      return { runs, wickets, overs, raw };
    }
  }

  if (fallbackIntScore !== null && fallbackIntScore !== undefined && String(fallbackIntScore).trim() !== "") {
    const runs = Number(fallbackIntScore);
    if (!Number.isNaN(runs)) {
      return { runs, wickets: null, overs: null, raw: String(runs) };
    }
  }

  return null;
}

function extractTopPerformers(resultText) {
  const text = String(resultText || "").trim();
  if (!text) return [];
  const performers = [];
  const sentences = text
    .split(/(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const s of sentences) {
    if (/\b(top-scored|made|scored|won by|won toss|batted first|chased)\b/i.test(s) || /\d+-\d+-\d+-\d+/.test(s)) {
      if (s.toLowerCase().startsWith("venue:")) continue;
      if (s.toLowerCase().includes("full wicket/overs breakdown not available")) continue;
      const label = /\b(toss|batted first|chased)\b/i.test(s)
        ? "Match Flow"
        : /\b(won by|sweep)\b/i.test(s)
        ? "Result"
        : /\d+-\d+-\d+-\d+/.test(s)
        ? "Bowling"
        : "Batting";
      performers.push({ label, detail: s });
    }
  }

  return performers.slice(0, 5);
}

function classifySportsDbState(ev) {
  const status = String(ev.strStatus || "").trim().toUpperCase();
  const result = String(ev.strResult || "").trim();
  const hasScores =
    (ev.intHomeScore !== null && ev.intHomeScore !== undefined && String(ev.intHomeScore) !== "") ||
    (ev.intAwayScore !== null && ev.intAwayScore !== undefined && String(ev.intAwayScore) !== "");

  if (status === "FT" || status === "AOT" || /\b(won by|match tied|no result|drawn)\b/i.test(result)) {
    return "completed";
  }

  if (
    status === "LIVE" ||
    status === "IN PROGRESS" ||
    /\b(1H|2H|HT|SESSION|DAY \d+|STUMPS|LUNCH|TEA)\b/i.test(status)
  ) {
    return "live";
  }

  if (hasScores) return "completed";
  return "upcoming";
}

function normalizeSportsDbEvent(ev) {
  const homeName = cleanTeamDisplayName(ev.strHomeTeam || "Team A");
  const awayName = cleanTeamDisplayName(ev.strAwayTeam || "Team B");
  const state = classifySportsDbState(ev);
  const format = inferFormat(`${ev.strLeague || ""} ${ev.strResult || ""} ${ev.strFilename || ""}`);
  const category = inferCategory(ev.strLeague || "", `${homeName} ${awayName}`);

  const homeScore = extractInningsFromResult(ev.strResult, homeName, ev.intHomeScore);
  const awayScore = extractInningsFromResult(ev.strResult, awayName, ev.intAwayScore);
  const firstResultLine = String(ev.strResult || "").split(/\.\s+/)[0]?.trim();
  const statusText =
    state === "completed"
      ? firstResultLine || "Match Completed"
      : ev.dateEvent && ev.strTime
      ? `${ev.dateEvent} • ${ev.strTime.slice(0, 5)} UTC`
      : ev.dateEvent || "Upcoming Fixture";

  const tossMatch = String(ev.strResult || "").match(/[^.]*won toss[^.]*\./i);

  return {
    id: `tsdb-${ev.idEvent}`,
    source: "thesportsdb",
    matchNumber: ev.intRound ? `Match ${ev.intRound}` : undefined,
    seriesName: ev.strLeague || "International Cricket",
    title: `${homeName} vs ${awayName}`,
    format,
    category,
    state,
    statusText,
    dateISO: ev.dateEvent || null,
    timeUTC: ev.strTime ? ev.strTime.slice(0, 5) : null,
    venue: ev.strVenue || null,
    city: ev.strCity || null,
    country: ev.strCountry || null,
    thumbUrl: ev.strThumb || null,
    leagueBadgeUrl: ev.strLeagueBadge || null,
    teams: [
      {
        id: ev.idHomeTeam || null,
        name: homeName,
        shortName: deriveShortName(homeName),
        flagUrl: resolveTeamFlag(homeName, ev.strHomeTeamBadge),
        score: homeScore,
      },
      {
        id: ev.idAwayTeam || null,
        name: awayName,
        shortName: deriveShortName(awayName),
        flagUrl: resolveTeamFlag(awayName, ev.strAwayTeamBadge),
        score: awayScore,
      },
    ],
    resultSummary: ev.strResult || null,
    tossInfo: tossMatch ? tossMatch[0].trim() : null,
    topPerformers: extractTopPerformers(ev.strResult),
    externalUrl: `https://www.thesportsdb.com/event/${ev.idEvent}`,
  };
}

function parseBbcRssXml(xml) {
  const items = [];
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  let idx = 0;

  for (const m of itemMatches) {
    const block = m[1];
    const getTag = (tag) => {
      const tagMatch = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
      const unwrapped = (tagMatch?.[1] || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
      return decodeHtmlEntities(unwrapped.replace(/<[^>]+>/g, " "));
    };

    const title = getTag("title");
    const link = getTag("link");
    const description = getTag("description");
    const pubDate = getTag("pubDate");
    const thumbMatch = block.match(/<media:thumbnail[^>]+url="([^"]+)"/i);
    const thumbnailUrl = thumbMatch?.[1] ? decodeHtmlEntities(thumbMatch[1]) : null;

    if (title) {
      items.push({ id: `bbc-${idx++}`, title, description, link, pubDate, thumbnailUrl });
    }
    if (items.length >= 15) break;
  }

  return items;
}

async function fetchJsonSafe(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "NoharVikashManch/1.0 (+https://noharvikashmanch.netlify.app)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

async function fetchTextSafe(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "NoharVikashManch/1.0 (+https://noharvikashmanch.netlify.app)",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.text();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getDateWindowStrings() {
  const dates = [];
  const base = new Date();
  for (let offset = -2; offset <= 1; offset++) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + offset);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

async function fetchSportsDbMatchesCached() {
  if (sportsDbCache && Date.now() - sportsDbCache.timestamp < SPORTSDB_CACHE_TTL_MS) {
    return sportsDbCache.result;
  }

  const dates = getDateWindowStrings();
  const urls = dates.map((d) => `${SPORTSDB_BASE}/eventsday.php?d=${d}&s=Cricket`);
  const rawEventsMap = new Map();
  let successCount = 0;
  let lastError = "";

  for (let i = 0; i < urls.length; i++) {
    try {
      const val = await fetchJsonSafe(urls[i]);
      successCount++;
      if (Array.isArray(val?.events)) {
        for (const ev of val.events) {
          if (ev?.idEvent && ev.strSport === "Cricket") {
            rawEventsMap.set(String(ev.idEvent), ev);
          }
        }
      }
    } catch (err) {
      lastError = err?.message || "TheSportsDB request failed";
    }
    if (i < urls.length - 1) await sleep(130);
  }

  const matches = Array.from(rawEventsMap.values()).map(normalizeSportsDbEvent);
  const result = {
    ok: successCount > 0,
    matches,
    error: successCount === 0 ? lastError : undefined,
  };

  if (successCount > 0) {
    sportsDbCache = { timestamp: Date.now(), result };
  } else if (sportsDbCache) {
    return sportsDbCache.result;
  }

  return result;
}

function matchKey(m) {
  const names = m.teams.map((t) => t.name.toLowerCase().replace(/\s+women$/i, "w").replace(/[^a-z0-9]/g, "")).sort();
  return names.join("|");
}

export async function getCricketFeed({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (feedCache) {
    const age = now - feedCache.timestamp;
    if ((!forceRefresh && age < CACHE_TTL_MS) || (forceRefresh && age < MIN_FORCE_REFRESH_GAP_MS)) {
      return { ...feedCache.data, cached: true };
    }
  }

  const [espnResult, sportsDbResult, bbcResult] = await Promise.all([
    fetchTextSafe(ESPN_SCORES_URL)
      .then((html) => ({ ok: true, matches: parseEspnScoresHtml(html) }))
      .catch((err) => ({ ok: false, matches: [], error: err?.message || "ESPN scoreboard fetch failed" })),
    fetchSportsDbMatchesCached(),
    fetchTextSafe(BBC_CRICKET_RSS)
      .then((xml) => ({ ok: true, items: parseBbcRssXml(xml) }))
      .catch((err) => ({ ok: false, items: [], error: err?.message || "BBC RSS fetch failed" })),
  ]);

  // Deduplicate: prefer ESPN live ball-by-ball cards, supplement with unique TheSportsDB fixtures/results
  const merged = [...espnResult.matches];
  const existingKeys = new Set(espnResult.matches.map(matchKey));

  for (const tsMatch of sportsDbResult.matches) {
    const key = matchKey(tsMatch);
    if (!existingKeys.has(key)) {
      merged.push(tsMatch);
      existingKeys.add(key);
    }
  }

  const matches = merged.sort((a, b) => {
    const order = { live: 0, upcoming: 1, completed: 2 };
    if (order[a.state] !== order[b.state]) return order[a.state] - order[b.state];
    return 0;
  });

  const payload = {
    matches,
    news: bbcResult.items,
    sources: [
      {
        name: "ESPN Live Cricket Scoreboard",
        ok: espnResult.ok,
        count: espnResult.matches.length,
        ...(!espnResult.ok && espnResult.error ? { error: espnResult.error } : {}),
      },
      {
        name: "TheSportsDB Public Cricket API",
        ok: sportsDbResult.ok,
        count: sportsDbResult.matches.length,
        ...(!sportsDbResult.ok && sportsDbResult.error ? { error: sportsDbResult.error } : {}),
      },
      {
        name: "BBC Sport Cricket RSS",
        ok: bbcResult.ok,
        count: bbcResult.items.length,
        ...(!bbcResult.ok && bbcResult.error ? { error: bbcResult.error } : {}),
      },
    ],
    fetchedAt: new Date().toISOString(),
    cached: false,
  };

  if (matches.length > 0 || bbcResult.items.length > 0) {
    feedCache = { timestamp: Date.now(), data: payload };
  }

  return payload;
}

async function fetchTeamProfileCached(teamId) {
  if (!teamId) return null;
  const key = String(teamId);
  if (teamProfileCache.has(key)) return teamProfileCache.get(key);
  try {
    const data = await fetchJsonSafe(`${SPORTSDB_BASE}/lookupteam.php?id=${key}`);
    const t = data?.teams?.[0];
    if (!t) return null;
    const profile = {
      id: String(t.idTeam),
      name: cleanTeamDisplayName(t.strTeam),
      country: t.strCountry || null,
      badgeUrl: t.strBadge || null,
      description: t.strDescriptionEN || null,
    };
    teamProfileCache.set(key, profile);
    return profile;
  } catch {
    return null;
  }
}

function parseEspnGamePageDetails(html) {
  const ogTitle = decodeHtmlEntities(
    html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i)?.[1] ||
      html.match(/<title>([^<]+)<\/title>/i)?.[1] ||
      ""
  );

  const performers = [];
  const parenMatch = ogTitle.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const parts = parenMatch[1].split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (/\bov\b/i.test(part)) {
        performers.push({ label: "Current Overs", detail: part });
      } else if (/\d+\/\d+/.test(part)) {
        performers.push({ label: "Bowler", detail: part });
      } else if (/\d+\*?/.test(part)) {
        performers.push({ label: "At Crease", detail: part });
      }
    }
  }

  // Extract toss / session note
  const noteRaw = html.match(/class="cscore_notes_game"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || "";
  const noteText = decodeHtmlEntities(noteRaw.replace(/<[^>]+>/g, " "));
  const tossInfo = /won toss/i.test(noteText) ? noteText : null;

  // Extract live summary stats (CRR, Min. Ov. Rem, Last 10 Ov)
  const liveStats = [];
  const statBlocks = [...html.matchAll(/<div class="gp__cricket__stat[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi)];
  for (const m of statBlocks) {
    const block = m[1];
    const title = decodeHtmlEntities(
      (block.match(/gp__cricket__title--desktop[^>]*>([\s\S]*?)<\/h3>/i)?.[1] || "").replace(/<[^>]+>/g, " ")
    );
    const val = decodeHtmlEntities((block.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "").replace(/<[^>]+>/g, " "));
    if (title && val && !liveStats.some((s) => s.label === title)) {
      liveStats.push({ label: title, value: val });
    }
  }

  // Extract BATSMEN table rows
  const battingRows = [];
  const batSection = html.match(/BATSMEN<\/th>[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || "";
  if (batSection) {
    const rows = [...batSection.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    for (const r of rows) {
      const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]);
      if (cells.length >= 6) {
        const longName = decodeHtmlEntities(cells[0].match(/class="long-name"[^>]*>([^<]+)</i)?.[1] || cells[0].replace(/<[^>]+>/g, " "));
        const hand = decodeHtmlEntities(cells[0].match(/\((lhb|rhb)\)/i)?.[0] || "");
        const cleanCell = (idx) => decodeHtmlEntities(cells[idx].replace(/<[^>]+>/g, " "));
        battingRows.push({
          name: `${longName}${hand ? ` ${hand}` : ""}`.trim(),
          runs: cleanCell(1),
          balls: cleanCell(2),
          fours: cleanCell(3),
          sixes: cleanCell(4),
          sr: cleanCell(5),
        });
      }
    }
  }

  // Extract BOWLERS table rows
  const bowlingRows = [];
  const bowlSection = html.match(/BOWLERS<\/th>[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || "";
  if (bowlSection) {
    const rows = [...bowlSection.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    for (const r of rows) {
      const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]);
      if (cells.length >= 6) {
        const longName = decodeHtmlEntities(cells[0].match(/class="long-name"[^>]*>([^<]+)</i)?.[1] || cells[0].replace(/<[^>]+>/g, " "));
        const cleanCell = (idx) => decodeHtmlEntities(cells[idx].replace(/<[^>]+>/g, " "));
        bowlingRows.push({
          name: longName,
          overs: cleanCell(1),
          maidens: cleanCell(2),
          runs: cleanCell(3),
          wickets: cleanCell(4),
          econ: cleanCell(5),
        });
      }
    }
  }

  // Extract Key Stats (Partnership, Last Bat, FoW, Reviews)
  const keyStats = {};
  const resultsItems = [...html.matchAll(/<div class="resultsItem"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi)];
  const rawResultsSection = html.match(/class="resultsItem"[\s\S]{0,2200}?<\/tr>/i)?.[0] || "";
  if (rawResultsSection) {
    const pMatch = rawResultsSection.match(/Current Partnership\s*:[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
    if (pMatch?.[1]) keyStats.partnership = decodeHtmlEntities(pMatch[1].replace(/<[^>]+>/g, " "));

    const lMatch = rawResultsSection.match(/Last Bat\s*:[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
    if (lMatch?.[1]) keyStats.lastWicket = decodeHtmlEntities(lMatch[1].replace(/<[^>]+>/g, " "));

    const fMatch = rawResultsSection.match(/FoW\s*:[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
    if (fMatch?.[1]) keyStats.fow = decodeHtmlEntities(fMatch[1].replace(/<[^>]+>/g, " "));
  }
  const revMatch = html.match(/Reviews remaining:<\/div>([\s\S]*?)<\/td>/i)?.[1];
  if (revMatch) {
    const cleanRev = decodeHtmlEntities(
      revMatch
        .replace(/<div class="label short"[^>]*>[\s\S]*?<\/div>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    );
    if (cleanRev) keyStats.reviews = cleanRev;
  }

  // Extract Recent Balls
  const recentBalls = [];
  const recentBlock = html.match(/class="recent-overs-wrapper"[\s\S]{0,2000}?<\/tr>/i)?.[0] || "";
  if (recentBlock) {
    const tokens = [...recentBlock.matchAll(/<(?:div|span)[^>]*class="(?:over-score|)"[^>]*>([^<]+)<\/(?:div|span)>/gi)]
      .map((m) => decodeHtmlEntities(m[1]))
      .filter((tok) => tok && tok !== "Recent" && tok.length <= 4);
    for (const t of tokens) {
      if (recentBalls.length < 24) recentBalls.push(t);
    }
  }

  // Extract Ball-by-Ball Commentary & End-of-Over summaries
  const commentary = [];
  const commParts = html.split('<div class="commentary-item ');
  for (let i = 1; i < commParts.length && commentary.length < 24; i++) {
    const block = commParts[i];
    const isEndOver = block.startsWith("end-of-over");
    if (isEndOver) {
      const header = decodeHtmlEntities(
        (block.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i)?.[1] || "").replace(/<[^>]+>/g, " ")
      );
      const lists = [...block.matchAll(/<ul class="two-col-table"[^>]*>([\s\S]*?)<\/ul>/gi)];
      const extractList = (ulHtml) =>
        [...String(ulHtml || "").matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) =>
          decodeHtmlEntities(m[1].replace(/<span[^>]*>/g, " ").replace(/<[^>]+>/g, " "))
        );
      commentary.push({
        id: `comm-over-${i}`,
        type: "over-summary",
        overHeader: header,
        text: header,
        battersSummary: extractList(lists[0]?.[1]),
        bowlersSummary: extractList(lists[1]?.[1]),
      });
    } else {
      const overStamp = decodeHtmlEntities(block.match(/class="time-stamp"[^>]*>([^<]+)</i)?.[1] || "");
      const scoreBadge = decodeHtmlEntities(block.match(/class="over-score"[^>]*>([^<]+)</i)?.[1] || "");
      const desc = decodeHtmlEntities(
        (block.match(/<div class="description"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "").replace(/<[^>]+>/g, " ")
      );
      if (desc) {
        commentary.push({
          id: `comm-ball-${i}`,
          type: "ball",
          over: overStamp || undefined,
          scoreBadge: scoreBadge || undefined,
          text: desc,
        });
      }
    }
  }

  return { performers, tossInfo, liveStats, battingRows, bowlingRows, keyStats, recentBalls, commentary };
}

function parseEspnScorecardHtml(html) {
  const inningsList = [];
  const items = String(html || "").split('<li class="accordion-item"');

  for (let i = 1; i < items.length; i++) {
    const block = items[i];
    const title = decodeHtmlEntities(block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1]?.replace(/<[^>]+>/g, " ") || `Innings ${i}`);
    const batSection = block.match(/class="scorecard-section batsmen"[\s\S]*?(?=<div class="scorecard-section bowling"|<\/li>)/i)?.[0] || "";
    const bowlSection = block.match(/class="scorecard-section bowling"[\s\S]*$/i)?.[0] || "";

    const batters = [];
    const batWraps = batSection.split('<div class="wrap batsmen"');
    for (let b = 1; b < batWraps.length; b++) {
      const bw = batWraps[b];
      const name = decodeHtmlEntities(bw.match(/<div class="cell batsmen"[^>]*>([\s\S]*?)<\/div>/i)?.[1]?.replace(/<[^>]+>/g, " ") || "");
      const dismissal = decodeHtmlEntities(bw.match(/<div class="cell commentary"[^>]*>([\s\S]*?)<\/div>/i)?.[1]?.replace(/<[^>]+>/g, " ") || "");
      const runsCells = [...bw.matchAll(/<div class="cell runs"[^>]*>([\s\S]*?)<\/div>/gi)].map((m) =>
        decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " "))
      );
      if (name && runsCells.length >= 5) {
        batters.push({
          name,
          dismissal: dismissal || "not out",
          runs: runsCells[0],
          balls: runsCells[1],
          fours: runsCells[2],
          sixes: runsCells[3],
          sr: runsCells[4],
        });
      }
    }

    const extrasMatch = batSection.match(/<div class="wrap extras"[\s\S]*?<div class="cell"[^>]*>Extras<\/div>\s*<div class="cell"[^>]*>([\s\S]*?)<\/div>/i);
    const extras = extrasMatch?.[1] ? decodeHtmlEntities(extrasMatch[1].replace(/<[^>]+>/g, " ")) : null;

    const totalMatch = batSection.match(/<div class="wrap total"[\s\S]*?<div class="cell"[^>]*>TOTAL<\/div>\s*<div class="cell"[^>]*>([\s\S]*?)<\/div>/i);
    const total = totalMatch?.[1] ? decodeHtmlEntities(totalMatch[1].replace(/<[^>]+>/g, " ")) : null;

    let yetToBat = [];
    let fallOfWickets = null;
    const dnbBlocks = [...batSection.matchAll(/<div class="wrap dnb"[\s\S]*?<div class="cell"[^>]*>([\s\S]*?)<\/div>/gi)];
    for (const d of dnbBlocks) {
      const txt = decodeHtmlEntities(d[1].replace(/<[^>]+>/g, " "));
      if (/^Yet to bat\s*:/i.test(txt) || /^Did not bat\s*:/i.test(txt)) {
        yetToBat = txt
          .replace(/^(Yet to bat|Did not bat)\s*:\s*/i, "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (/^Fall of wickets\s*:/i.test(txt)) {
        fallOfWickets = txt.replace(/^Fall of wickets\s*:\s*/i, "").trim();
      }
    }

    const bowlers = [];
    const bowlBody = bowlSection.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || "";
    if (bowlBody) {
      const rows = [...bowlBody.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
      for (const r of rows) {
        const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) =>
          decodeHtmlEntities(c[1].replace(/<[^>]+>/g, " "))
        );
        // Columns: Bowler | mobile-highlight | O | M | R | W | Econ | WD | NB
        const numericCells = cells.slice(1).filter((val) => val !== "");
        if (cells[0] && numericCells.length >= 5) {
          bowlers.push({
            name: cells[0],
            overs: numericCells[0],
            maidens: numericCells[1],
            runs: numericCells[2],
            wickets: numericCells[3],
            econ: numericCells[4],
            wides: numericCells[5] ?? undefined,
            noBalls: numericCells[6] ?? undefined,
          });
        }
      }
    }

    if (batters.length > 0 || bowlers.length > 0) {
      inningsList.push({ title, batters, extras, total, yetToBat, fallOfWickets, bowlers });
    }
  }

  return inningsList;
}

export async function getCricketMatchDetail(rawId) {
  const idStr = String(rawId || "").trim();
  const isEspn = idStr.startsWith("espn-");
  const cleanId = idStr.replace(/^(espn|tsdb)-/, "").trim();

  if (!/^\d+$/.test(cleanId)) {
    return {
      match: null,
      homeTeamProfile: null,
      awayTeamProfile: null,
      otherMatches: [],
      relatedNews: [],
      fetchedAt: new Date().toISOString(),
      error: "Invalid match ID.",
    };
  }

  try {
    const feedData = await getCricketFeed({ forceRefresh: isEspn }).catch(() => ({ matches: [], news: [] }));
    let normalized = (feedData.matches || []).find((m) => m.id === idStr || m.id === `espn-${cleanId}` || m.id === `tsdb-${cleanId}`) || null;

    if (normalized && normalized.source === "espn-live" && normalized.externalUrl) {
      const scorecardUrl = normalized.externalUrl.replace(/\/game\//i, "/scorecard/");
      const [gameRes, scorecardRes] = await Promise.allSettled([
        fetchTextSafe(normalized.externalUrl),
        scorecardUrl !== normalized.externalUrl ? fetchTextSafe(scorecardUrl) : Promise.resolve(""),
      ]);

      if (gameRes.status === "fulfilled" && gameRes.value) {
        const parsedDetails = parseEspnGamePageDetails(gameRes.value);
        normalized = {
          ...normalized,
          ...(parsedDetails.tossInfo ? { tossInfo: parsedDetails.tossInfo } : {}),
          ...(parsedDetails.performers.length > 0 ? { topPerformers: parsedDetails.performers } : {}),
          ...(parsedDetails.liveStats.length > 0 ? { liveStats: parsedDetails.liveStats } : {}),
          ...(parsedDetails.battingRows.length > 0 ? { battingRows: parsedDetails.battingRows } : {}),
          ...(parsedDetails.bowlingRows.length > 0 ? { bowlingRows: parsedDetails.bowlingRows } : {}),
          ...(Object.keys(parsedDetails.keyStats).length > 0 ? { keyStats: parsedDetails.keyStats } : {}),
          ...(parsedDetails.recentBalls.length > 0 ? { recentBalls: parsedDetails.recentBalls } : {}),
          ...(parsedDetails.commentary.length > 0 ? { commentary: parsedDetails.commentary } : {}),
        };
      }

      if (scorecardRes.status === "fulfilled" && scorecardRes.value) {
        const fullScorecard = parseEspnScorecardHtml(scorecardRes.value);
        if (fullScorecard.length > 0) {
          normalized = {
            ...normalized,
            fullScorecard,
          };
        }
      }
    }

    if (!normalized && !isEspn) {
      const eventData = await fetchJsonSafe(`${SPORTSDB_BASE}/lookupevent.php?id=${cleanId}`);
      const ev = Array.isArray(eventData?.events) ? eventData.events[0] : null;
      if (ev) normalized = normalizeSportsDbEvent(ev);
    }

    if (!normalized) {
      return {
        match: null,
        homeTeamProfile: null,
        awayTeamProfile: null,
        otherMatches: (feedData.matches || []).slice(0, 8),
        relatedNews: feedData.news || [],
        fetchedAt: new Date().toISOString(),
        error: "Match not found in public feed.",
      };
    }

    const homeId = normalized.teams?.[0]?.id;
    const awayId = normalized.teams?.[1]?.id;
    const homeTeamProfile = await fetchTeamProfileCached(homeId);
    if (homeId && awayId) await sleep(120);
    const awayTeamProfile = await fetchTeamProfileCached(awayId);

    return {
      match: normalized,
      homeTeamProfile,
      awayTeamProfile,
      otherMatches: (feedData.matches || []).slice(0, 10),
      relatedNews: feedData.news || [],
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      match: null,
      homeTeamProfile: null,
      awayTeamProfile: null,
      otherMatches: [],
      relatedNews: [],
      fetchedAt: new Date().toISOString(),
      error: err?.message || "Failed to load match details.",
    };
  }
}
