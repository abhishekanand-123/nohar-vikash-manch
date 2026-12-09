import { supabase } from "@/integrations/supabase/client";
import {
  CricketFeedResponse,
  CricketMatch,
  CricketMatchDetailResponse,
  CricketMatchFormat,
  CricketMatchState,
} from "./types";
import { deriveShortName, parseScoreString, resolveFlagUrl } from "./cricbuzzParser";

const HTML_CACHE_KEY = "nvm_cricket_html_matches_v1";

export function saveHtmlParsedMatches(matches: CricketMatch[]) {
  try {
    sessionStorage.setItem(HTML_CACHE_KEY, JSON.stringify(matches));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHtmlParsedMatches(): CricketMatch[] {
  try {
    const raw = sessionStorage.getItem(HTML_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CricketMatch[]) : [];
  } catch {
    return [];
  }
}

export function clearHtmlParsedMatches() {
  try {
    sessionStorage.removeItem(HTML_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function calculateRunRate(runs: number | null | undefined, overs: string | null | undefined): string | null {
  if (runs === null || runs === undefined || !overs) return null;
  const parts = String(overs).split(".");
  const wholeOvers = Number(parts[0]);
  const balls = parts[1] ? Number(parts[1]) : 0;
  if (Number.isNaN(wholeOvers) || Number.isNaN(balls) || balls > 5) return null;
  const totalOvers = wholeOvers + balls / 6;
  if (totalOvers <= 0) return null;
  return (runs / totalOvers).toFixed(2);
}

export function formatMatchDateTimeIST(dateISO?: string | null, timeUTC?: string | null): string {
  if (!dateISO) return "Schedule TBA";
  try {
    const iso = timeUTC ? `${dateISO}T${timeUTC}:00Z` : `${dateISO}T00:00:00Z`;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return dateISO;
    if (!timeUTC) {
      return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    }
    return date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }) + " IST";
  } catch {
    return dateISO;
  }
}

function mapVillageSportToCricketMatch(row: {
  id: string;
  title: string;
  description: string | null;
  sport_type: string | null;
  status: string | null;
  event_date: string | null;
  image: string | null;
}): CricketMatch {
  const statusLower = (row.status || "").toLowerCase();
  let state: CricketMatchState = "upcoming";
  if (statusLower.includes("live") || statusLower.includes("ongoing") || statusLower.includes("चालू")) {
    state = "live";
  } else if (statusLower.includes("complete") || statusLower.includes("finish") || statusLower.includes("संपन्न")) {
    state = "completed";
  }

  // Try splitting "Team A vs Team B" from title
  const vsMatch = row.title.split(/\s+vs\.?\s+|\s+v\s+/i);
  const teamA = vsMatch[0]?.trim() || "Nohar XI";
  const teamB = vsMatch[1]?.trim() || "Village Challengers";

  const plainDesc = (row.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const scoreMatches = Array.from(plainDesc.matchAll(/(\d{1,3}[-/]\d{1,2}(?:\s*\([\d.]+\))?)/g)).map((m) => m[1]);

  return {
    id: `village-${row.id}`,
    source: "village-db",
    matchNumber: "ग्राम क्रिकेट",
    seriesName: "Nohar Village Cricket Club",
    title: row.title,
    format: "LOCAL",
    category: "village",
    state,
    statusText: row.status || (row.event_date ? `Scheduled • ${row.event_date}` : "Village Tournament"),
    dateISO: row.event_date || null,
    venue: "नोहर खेल मैदान (Nohar Ground)",
    city: "Gwalpara, Madhepura",
    country: "India",
    thumbUrl: row.image || null,
    teams: [
      {
        name: teamA,
        shortName: deriveShortName(teamA),
        flagUrl: null,
        score: scoreMatches[0] ? parseScoreString(scoreMatches[0]) : null,
      },
      {
        name: teamB,
        shortName: deriveShortName(teamB),
        flagUrl: null,
        score: scoreMatches[1] ? parseScoreString(scoreMatches[1]) : null,
      },
    ],
    resultSummary: plainDesc || null,
  };
}

function mapSportsDbEventToMatch(ev: any): CricketMatch {
  const homeName = String(ev.strHomeTeam || "Team A").replace(/\s+Cricket$/i, "").trim();
  const awayName = String(ev.strAwayTeam || "Team B").replace(/\s+Cricket$/i, "").trim();
  const statusUpper = String(ev.strStatus || "").toUpperCase();
  const hasScore = ev.intHomeScore !== null && ev.intHomeScore !== undefined && String(ev.intHomeScore) !== "";
  const state: CricketMatchState =
    statusUpper === "FT" || /\bwon by\b/i.test(ev.strResult || "")
      ? "completed"
      : hasScore
      ? "completed"
      : "upcoming";
  const leagueText = String(ev.strLeague || "").toLowerCase();
  const format: CricketMatchFormat = leagueText.includes("test")
    ? "TEST"
    : leagueText.includes("twenty20")
    ? "T20I"
    : leagueText.includes("t20")
    ? "T20"
    : leagueText.includes("one day")
    ? "ODI"
    : "CRICKET";

  return {
    id: `tsdb-${ev.idEvent}`,
    source: "thesportsdb",
    matchNumber: ev.intRound ? `Match ${ev.intRound}` : undefined,
    seriesName: ev.strLeague || "International Cricket",
    title: `${homeName} vs ${awayName}`,
    format,
    state,
    statusText:
      state === "completed"
        ? String(ev.strResult || "Completed").split(/\.\s+/)[0]
        : `${ev.dateEvent || ""} ${ev.strTime ? ev.strTime.slice(0, 5) + " UTC" : ""}`.trim() || "Upcoming",
    dateISO: ev.dateEvent || null,
    timeUTC: ev.strTime ? ev.strTime.slice(0, 5) : null,
    venue: ev.strVenue || null,
    city: ev.strCity || null,
    country: ev.strCountry || null,
    teams: [
      {
        id: ev.idHomeTeam || null,
        name: homeName,
        shortName: deriveShortName(homeName),
        flagUrl: resolveFlagUrl(homeName, ev.strHomeTeamBadge),
        score:
          ev.intHomeScore != null && ev.intHomeScore !== ""
            ? { runs: Number(ev.intHomeScore), wickets: null, overs: null, raw: String(ev.intHomeScore) }
            : null,
      },
      {
        id: ev.idAwayTeam || null,
        name: awayName,
        shortName: deriveShortName(awayName),
        flagUrl: resolveFlagUrl(awayName, ev.strAwayTeamBadge),
        score:
          ev.intAwayScore != null && ev.intAwayScore !== ""
            ? { runs: Number(ev.intAwayScore), wickets: null, overs: null, raw: String(ev.intAwayScore) }
            : null,
      },
    ],
    resultSummary: ev.strResult || null,
    externalUrl: `https://www.thesportsdb.com/event/${ev.idEvent}`,
  };
}

async function fetchJsonEndpoint<T>(urls: string[], signal?: AbortSignal): Promise<T> {
  let lastError: Error | null = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal });
      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `HTTP ${res.status}`);
      }
      if (!contentType.includes("application/json")) {
        throw new Error("Endpoint returned HTML instead of JSON");
      }
      return (await res.json()) as T;
    } catch (err: any) {
      if (err?.name === "AbortError") throw err;
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError ?? new Error("Cricket API unreachable");
}

async function fetchTheSportsDbBrowserFallback(signal?: AbortSignal): Promise<CricketMatch[]> {
  const base = new Date();
  const dates = [-1, 0, 1].map((offset) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  });

  const settled = await Promise.allSettled(
    dates.map((d) =>
      fetch(`https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=${d}&s=Cricket`, { signal }).then((r) =>
        r.ok ? r.json() : null
      )
    )
  );

  const byId = new Map<string, any>();
  for (const res of settled) {
    if (res.status === "fulfilled" && Array.isArray(res.value?.events)) {
      for (const ev of res.value.events) {
        if (ev?.idEvent && ev.strSport === "Cricket") {
          byId.set(String(ev.idEvent), ev);
        }
      }
    }
  }

  return Array.from(byId.values()).map(mapSportsDbEventToMatch);
}

export async function fetchCricketDashboard(options: { forceRefresh?: boolean; signal?: AbortSignal } = {}): Promise<CricketFeedResponse> {
  const suffix = options.forceRefresh ? "?refresh=1" : "";

  const [apiRes, villageRes] = await Promise.allSettled([
    fetchJsonEndpoint<CricketFeedResponse>(
      [`/api/cricket${suffix}`, `/.netlify/functions/cricket${suffix}`],
      options.signal
    ),
    supabase
      .from("sports")
      .select("id,title,description,sport_type,status,event_date,image")
      .order("event_date", { ascending: false })
      .limit(20),
  ]);

  let feed: CricketFeedResponse = {
    matches: [],
    news: [],
    sources: [],
    fetchedAt: new Date().toISOString(),
    cached: false,
  };

  if (apiRes.status === "fulfilled") {
    feed = apiRes.value;
  } else {
    // Fallback to browser-CORS TheSportsDB public endpoint so international matches still load
    try {
      const fallbackMatches = await fetchTheSportsDbBrowserFallback(options.signal);
      feed.matches = fallbackMatches;
      feed.sources.push({
        name: "TheSportsDB Direct Fallback",
        ok: true,
        count: fallbackMatches.length,
      });
    } catch {
      feed.sources.push({
        name: "Live Public Cricket API",
        ok: false,
        count: 0,
        error: apiRes.reason?.message || "Could not reach /api/cricket endpoint",
      });
    }
  }

  // Merge Village Cricket matches from Supabase sports table
  if (villageRes.status === "fulfilled" && Array.isArray(villageRes.value.data)) {
    const cricketRows = villageRes.value.data.filter((r) => {
      const text = `${r.sport_type || ""} ${r.title || ""}`.toLowerCase();
      return text.includes("cricket") || text.includes("क्रिकेट");
    });
    const villageMatches = cricketRows.map(mapVillageSportToCricketMatch);
    feed.matches = [...feed.matches, ...villageMatches];
    feed.sources.push({
      name: "Nohar Village Sports DB",
      ok: true,
      count: villageMatches.length,
    });
  } else {
    feed.sources.push({
      name: "Nohar Village Sports DB",
      ok: false,
      count: 0,
      error: "Could not load village cricket records",
    });
  }

  // Merge any user-imported HTML-parsed matches from sessionStorage
  const htmlMatches = loadHtmlParsedMatches();
  if (htmlMatches.length > 0) {
    const existingIds = new Set(feed.matches.map((m) => m.id));
    const uniqueHtml = htmlMatches.filter((m) => !existingIds.has(m.id));
    feed.matches = [...uniqueHtml, ...feed.matches];
  }

  return feed;
}

export async function fetchCricketMatchDetail(
  matchId: string,
  signal?: AbortSignal
): Promise<CricketMatchDetailResponse> {
  // 1. Check HTML-parsed matches cached in sessionStorage
  if (matchId.startsWith("cb-")) {
    const htmlMatches = loadHtmlParsedMatches();
    const found = htmlMatches.find((m) => m.id === matchId) ?? null;
    return {
      match: found,
      relatedNews: [],
      fetchedAt: new Date().toISOString(),
      ...(found ? {} : { error: "Parsed match not found in current session. Re-parse HTML on the Cricket page." }),
    };
  }

  // 2. Check Supabase Village Cricket matches
  if (matchId.startsWith("village-")) {
    const rawUuid = matchId.replace(/^village-/, "");
    const { data, error } = await supabase
      .from("sports")
      .select("id,title,description,sport_type,status,event_date,image")
      .eq("id", rawUuid)
      .maybeSingle();

    if (error || !data) {
      return {
        match: null,
        relatedNews: [],
        fetchedAt: new Date().toISOString(),
        error: error?.message || "Village match not found.",
      };
    }

    return {
      match: mapVillageSportToCricketMatch(data),
      relatedNews: [],
      fetchedAt: new Date().toISOString(),
    };
  }

  // 3. Fetch live match detail from /api/cricket/:id (with Netlify function & CORS fallback)
  const encodedId = encodeURIComponent(matchId);
  try {
    return await fetchJsonEndpoint<CricketMatchDetailResponse>(
      [`/api/cricket/${encodedId}`, `/.netlify/functions/cricket?id=${encodedId}`],
      signal
    );
  } catch (err: any) {
    if (err?.name === "AbortError") throw err;

    // Fallback for tsdb-* IDs directly via TheSportsDB CORS endpoint
    if (matchId.startsWith("tsdb-")) {
      const rawId = matchId.replace(/^tsdb-/, "");
      const res = await fetch(`https://www.thesportsdb.com/api/v1/json/123/lookupevent.php?id=${encodeURIComponent(rawId)}`, {
        signal,
      });
      if (res.ok) {
        const data = await res.json();
        const ev = Array.isArray(data?.events) ? data.events[0] : null;
        if (ev) {
          return {
            match: mapSportsDbEventToMatch(ev),
            relatedNews: [],
            fetchedAt: new Date().toISOString(),
          };
        }
      }
    }

    return {
      match: null,
      relatedNews: [],
      fetchedAt: new Date().toISOString(),
      error: "Live match details endpoint is temporarily unavailable.",
    };
  }
}

export interface VillageCricketMedia {
  photos: Array<{ id: string; title: string | null; image: string; category: string | null }>;
  videos: Array<{ id: string; title: string; description: string | null; embed_url: string | null; file_url: string | null }>;
}

export async function fetchVillageCricketMedia(): Promise<VillageCricketMedia> {
  const [photosRes, videosRes] = await Promise.allSettled([
    supabase
      .from("gallery")
      .select("id,title,image,category")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("videos")
      .select("id,title,description,embed_url,file_url")
      .order("sort_order", { ascending: true })
      .limit(8),
  ]);

  const photos =
    photosRes.status === "fulfilled" && Array.isArray(photosRes.value.data) ? photosRes.value.data : [];
  const videos =
    videosRes.status === "fulfilled" && Array.isArray(videosRes.value.data) ? videosRes.value.data : [];

  return { photos: photos.slice(0, 4), videos: videos.slice(0, 4) };
}
