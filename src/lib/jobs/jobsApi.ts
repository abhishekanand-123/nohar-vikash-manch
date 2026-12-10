import {
  INITIAL_JOBS_SNAPSHOT,
  JOB_CATEGORIES,
  reconstructUrlFromJobId,
} from "./jobsParser";
import {
  JobDetail,
  JobItem,
  JobMarqueeAlert,
  JobQuickHighlight,
  JobsDetailResponse,
  JobsFeedResponse,
} from "./types";

const HTML_JOBS_CACHE_KEY = "nvm_sarkari_parsed_jobs_v1";

interface SavedHtmlJobsPayload {
  highlights: JobQuickHighlight[];
  marqueeAlerts: JobMarqueeAlert[];
  items: JobItem[];
}

export function saveHtmlParsedJobs(payload: SavedHtmlJobsPayload) {
  try {
    sessionStorage.setItem(HTML_JOBS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function loadHtmlParsedJobs(): SavedHtmlJobsPayload | null {
  try {
    const raw = sessionStorage.getItem(HTML_JOBS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.items)) {
      return parsed as SavedHtmlJobsPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearHtmlParsedJobs() {
  try {
    sessionStorage.removeItem(HTML_JOBS_CACHE_KEY);
  } catch {
    // ignore
  }
}

async function fetchJsonEndpoint<T>(paths: string[], signal?: AbortSignal): Promise<T> {
  let lastError: Error | null = null;
  for (const path of paths) {
    try {
      const res = await fetch(path, {
        signal,
        headers: { Accept: "application/json" },
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(`Endpoint ${path} returned non-JSON response`);
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error((data && data.error) || `HTTP ${res.status}`);
      }
      return data as T;
    } catch (err: any) {
      if (err?.name === "AbortError") throw err;
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError || new Error("Unable to reach Sarkari Jobs endpoint");
}

function dedupeItems(list: JobItem[]): JobItem[] {
  const seen = new Set<string>();
  const out: JobItem[] = [];
  for (const item of list) {
    const key = `${item.category}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export async function fetchJobsDashboard(
  options: { forceRefresh?: boolean; signal?: AbortSignal } = {}
): Promise<JobsFeedResponse> {
  const suffix = options.forceRefresh ? "?refresh=1" : "";
  const customParsed = loadHtmlParsedJobs();

  let feed: JobsFeedResponse = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    highlights: INITIAL_JOBS_SNAPSHOT.highlights,
    marqueeAlerts: INITIAL_JOBS_SNAPSHOT.marqueeAlerts,
    items: INITIAL_JOBS_SNAPSHOT.items,
    privateJobs: [],
    sources: [],
  };

  try {
    const live = await fetchJsonEndpoint<JobsFeedResponse>(
      [`/api/jobs${suffix}`, `/.netlify/functions/jobs${suffix}`],
      options.signal
    );

    const hasLiveItems = Array.isArray(live.items) && live.items.length > 0;
    feed = {
      fetchedAt: live.fetchedAt || new Date().toISOString(),
      cached: Boolean(live.cached),
      highlights:
        Array.isArray(live.highlights) && live.highlights.length > 0
          ? live.highlights
          : INITIAL_JOBS_SNAPSHOT.highlights,
      marqueeAlerts:
        Array.isArray(live.marqueeAlerts) && live.marqueeAlerts.length > 0
          ? live.marqueeAlerts
          : INITIAL_JOBS_SNAPSHOT.marqueeAlerts,
      items: hasLiveItems
        ? dedupeItems(live.items)
        : INITIAL_JOBS_SNAPSHOT.items,
      privateJobs: Array.isArray(live.privateJobs) ? live.privateJobs : [],
      sources: Array.isArray(live.sources) ? live.sources : [],
    };
  } catch (err: any) {
    if (err?.name === "AbortError") throw err;
    feed.sources.push({
      name: "Live Public Portal & RSS",
      ok: false,
      count: 0,
      error: err?.message || "Showing verified snapshot",
    });
  }

  if (customParsed && customParsed.items.length > 0) {
    feed = {
      ...feed,
      highlights:
        customParsed.highlights.length > 0 ? customParsed.highlights : feed.highlights,
      marqueeAlerts:
        customParsed.marqueeAlerts.length > 0 ? customParsed.marqueeAlerts : feed.marqueeAlerts,
      items: dedupeItems([...customParsed.items, ...feed.items]),
      sources: [
        {
          name: "HTML Extractor Snapshot",
          ok: true,
          count: customParsed.items.length,
        },
        ...feed.sources,
      ],
    };
  }

  return feed;
}

function buildFallbackJobDetail(
  id: string,
  knownItem?: JobItem,
  targetUrl?: string
): JobDetail {
  const cat = knownItem?.category || "latestjob";
  const catMeta = JOB_CATEGORIES.find((c) => c.id === cat);
  const resolvedUrl =
    knownItem?.url ||
    targetUrl ||
    reconstructUrlFromJobId(id) ||
    catMeta?.viewMoreUrl ||
    "https://www.sarkariresult.com/";

  return {
    id,
    title: knownItem?.title || id.replace(/__/g, " / ").replace(/-/g, " ").toUpperCase(),
    postDate: knownItem?.pubDate || "Latest Update (2026-27)",
    shortInfo:
      knownItem?.summary ||
      `${knownItem?.title || "This official update"} — view complete dates, fee details, eligibility, vacancy breakdown, and official direct link below.`,
    category: cat,
    sourceUrl: resolvedUrl,
    importantDates: [
      "Refer to the official department notification for exact application start and closing dates.",
    ],
    applicationFee: [
      "Category-wise examination/application fee is specified in the official notification PDF.",
    ],
    ageLimit: {
      heading: "Age Limit & Relaxation",
      points: [
        "Age relaxation applies as per Central/State Government recruitment rules.",
      ],
    },
    vacancies: [],
    extraTables: [],
    importantLinks: [
      {
        label: "Official Post / Apply / Download Link",
        url: resolvedUrl,
        linkText: "Open Official Link",
      },
      ...(catMeta?.viewMoreUrl
        ? [
            {
              label: `All ${catMeta.label} Updates`,
              url: catMeta.viewMoreUrl,
              linkText: "View Category Archive",
            },
          ]
        : []),
    ],
    extraSections: [],
    source: "snapshot-fallback",
  };
}

export async function fetchJobDetail(
  id: string,
  options: { targetUrl?: string; signal?: AbortSignal } = {}
): Promise<JobsDetailResponse> {
  const encodedId = encodeURIComponent(id);
  const customParsed = loadHtmlParsedJobs();
  const knownItem =
    customParsed?.items.find((i) => i.id === id) ||
    INITIAL_JOBS_SNAPSHOT.items.find((i) => i.id === id);

  const candidateUrl =
    options.targetUrl || knownItem?.url || reconstructUrlFromJobId(id) || "";
  const urlQuery = candidateUrl ? `?url=${encodeURIComponent(candidateUrl)}` : "";
  const fnQuery = candidateUrl
    ? `?id=${encodedId}&url=${encodeURIComponent(candidateUrl)}`
    : `?id=${encodedId}`;

  try {
    const res = await fetchJsonEndpoint<JobsDetailResponse>(
      [`/api/jobs/${encodedId}${urlQuery}`, `/.netlify/functions/jobs${fnQuery}`],
      options.signal
    );

    if (res.detail) {
      return res;
    }

    return {
      fetchedAt: res.fetchedAt || new Date().toISOString(),
      cached: Boolean(res.cached),
      detail: buildFallbackJobDetail(id, knownItem, candidateUrl),
      relatedItems: res.relatedItems || INITIAL_JOBS_SNAPSHOT.items.slice(0, 8),
      error: res.error,
    };
  } catch (err: any) {
    if (err?.name === "AbortError") throw err;
    return {
      fetchedAt: new Date().toISOString(),
      cached: false,
      detail: buildFallbackJobDetail(id, knownItem, candidateUrl),
      relatedItems: INITIAL_JOBS_SNAPSHOT.items.slice(0, 8),
      error: err?.message,
    };
  }
}
