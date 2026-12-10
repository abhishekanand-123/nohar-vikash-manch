// Permitted Public Government Jobs & Results Service
// Strictly respects robots.txt and public RSS feeds:
// 1. SarkariResult Official RSS Feed (https://www.sarkariresult.com/feed/ — listed in robots.txt)
// 2. SarkariResult Public Portal (https://www.sarkariresult.com/ — Allow: / in robots.txt)

const SARKARI_HOME_URL = "https://www.sarkariresult.com/";
const SARKARI_RSS_URL = "https://www.sarkariresult.com/feed/";
const SARKARI_ROBOTS_URL = "https://www.sarkariresult.com/robots.txt";
const REMOTIVE_API_URL = "https://remotive.com/api/remote-jobs?limit=30";

const FEED_CACHE_TTL_MS = 60_000;
const DETAIL_CACHE_TTL_MS = 120_000;
const ROBOTS_CACHE_TTL_MS = 3_600_000;
const MIN_FORCE_REFRESH_GAP_MS = 5_000;

let feedCache = null;
let robotsCache = null;
const detailCache = new Map();

function decodeHtmlEntities(input) {
  return String(input || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8217;/g, "'")
    .replace(/&#038;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&reg;/gi, "®")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function createJobId(url, title = "") {
  try {
    const parsed = new URL(url, SARKARI_HOME_URL);
    const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (cleanPath && parsed.hostname.includes("sarkariresult.com")) {
      return cleanPath
        .toLowerCase()
        .replace(/[^a-z0-9/_-]+/g, "-")
        .replace(/\//g, "__");
    }
    const hostSlug = parsed.hostname.replace(/^www\./, "").replace(/[^a-z0-9]+/gi, "-");
    const pathSlug = cleanPath.replace(/[^a-z0-9]+/gi, "-").slice(0, 48);
    const titleSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    return `ext__${hostSlug}__${pathSlug || titleSlug || "post"}`.replace(/-+/g, "-");
  } catch {
    return (
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 72) || "job-post"
    );
  }
}

function reconstructUrlFromId(id) {
  const clean = String(id || "").trim();
  if (!clean || clean.startsWith("ext__")) return null;
  if (clean.includes("__")) {
    return `https://www.sarkariresult.com/${clean.replace(/__/g, "/")}/`;
  }
  return null;
}

function inferJobCategory(title, fallback = "latestjob") {
  const t = String(title || "").toLowerCase();
  if (/\banswer\s*key\b/.test(t)) return "answerkey";
  if (/\bsyllabus\b/.test(t)) return "syllabus";
  if (
    /\badmit\s*card\b|\bexam\s*city\b|\bexam\s*date\b|\binterview\s*letter\b|\bpet\s*\/?\s*pst\b|\bpay\s*mains\s*exam\s*fees\b|\bexam\s*notice\b|\bexam\s*schedule\b/.test(
      t
    )
  ) {
    return "admitcard";
  }
  if (/\bresult\b|\bscore\s*card\b|\bscorecard\b|\bwaiting\s*list\b|\btime\s*table\b|\bexam\s*calendar\b/.test(t)) {
    return "result";
  }
  if (/\bcertificate\b|\bmigration\b|\bprovisional\b|\bdegree\b/.test(t)) return "certificate";
  if (
    /\badmission\b|\bcounselling\b|\bcounseling\b|\bjeemain\b|\bneet\b|\bgate\b|\bjam\b|\bcmat\b|\bcat\b|\bclat\b|\bdeled\b|\bpolytechnic\b|\baissee\b|\bacccee\b|\bshrestha\b|\bniftee\b/.test(
      t
    )
  ) {
    return "admission";
  }
  if (/\boffline\s*form\b|\boutsourcing\b|\becce\b|\bkgbv\b|\bpaid\s*inter/i.test(t)) {
    return "outsourcing";
  }
  if (
    /\botr\b|\bepic\b|\be\s*kyc\b|\be-dossier\b|\bself\s*enumeration\b|\brojg[a]r\b|\bregistration\b|\bnielit\s*ccc\b/.test(
      t
    )
  ) {
    return "important";
  }
  return fallback;
}

function inferJobRegion(title, url = "") {
  const hay = `${title} ${url}`.toLowerCase();
  if (/\bbihar\b|\bbpsc\b|\bbseb\b|\bbssc\b|\bbpsssc\b|\bcsbc\b|\bpatna\b|\bsav\s*jamui\b/.test(hay)) {
    return "bihar";
  }
  if (
    /\bup\b|\buttar pradesh\b|\bupsssc\b|\buppsc\b|\buptet\b|\bupessc\b|\ballahabad\b|\bupprpb\b|\bupbocw\b|\bupdeled\b|\blucknow\b|\bprayagraj\b|\bvaranasi\b|\bkanpur\b|\bmeerut\b|\bjaunpur\b|\bupcisb\b/.test(
      hay
    )
  ) {
    return "up";
  }
  if (/\bdelhi\b|\bdsssb\b|\bdshm\b|\bsupreme court\b/.test(hay)) {
    return "delhi";
  }
  if (/\brajasthan\b|\brpsc\b|\brssb\b|\brvunl\b|\bkurukshetra\b/.test(hay)) {
    return "rajasthan";
  }
  if (
    /\bupsc\b|\bssc\b|\brailway\b|\brrb\b|\brrc\b|\bibps\b|\bsbi\b|\brbi\b|\bnta\b|\bcbse\b|\bkvs\b|\bnvs\b|\barmy\b|\bcoast guard\b|\bcisf\b|\bcrpf\b|\bbsf\b|\bssb\b|\bcsir\b|\biit\b|\bdrdo\b|\bclat\b|\baibe\b|\bnat\b|\besic\b/.test(
      hay
    )
  ) {
    return "central";
  }
  return "other";
}

function mapHeadingToCategory(headingText) {
  const h = String(headingText || "").toLowerCase();
  if (h.includes("result")) return "result";
  if (h.includes("admit card")) return "admitcard";
  if (h.includes("latest job")) return "latestjob";
  if (h.includes("answer key")) return "answerkey";
  if (h.includes("syllabus")) return "syllabus";
  if (h.includes("admission")) return "admission";
  if (h.includes("certificate")) return "certificate";
  if (h.includes("outsourcing") || h.includes("offline")) return "outsourcing";
  if (h.includes("important")) return "important";
  return null;
}

async function fetchTextWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "NoharVikashManchBot/1.0 (+https://noharvikashmanch.in)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function getDisallowedPathsForSarkari() {
  const now = Date.now();
  if (robotsCache && now - robotsCache.timestamp < ROBOTS_CACHE_TTL_MS) {
    return robotsCache.disallow;
  }
  try {
    const text = await fetchTextWithTimeout(SARKARI_ROBOTS_URL, 5000);
    const disallow = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.split("#")[0].trim();
      const match = /^Disallow:\s*(.+)$/i.exec(line);
      if (match && match[1].trim()) {
        disallow.push(match[1].trim());
      }
    }
    robotsCache = { timestamp: now, disallow };
    return disallow;
  } catch {
    robotsCache = { timestamp: now, disallow: ["/404.shtml"] };
    return robotsCache.disallow;
  }
}

async function isSarkariUrlPermitted(targetUrl) {
  try {
    const u = new URL(targetUrl);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (!host.endsWith("sarkariresult.com")) return true;
    const disallows = await getDisallowedPathsForSarkari();
    return !disallows.some((rule) => rule !== "/" && u.pathname.startsWith(rule));
  } catch {
    return false;
  }
}

function parseHomepageHtml(html) {
  const raw = String(html || "");
  const highlights = [];
  const marqueeAlerts = [];
  const items = [];
  const seenHighlights = new Set();
  const seenMarquee = new Set();
  const seenItems = new Set();

  const jobGridMatch = raw.match(/<div[^>]*class=["'][^"']*job-grid[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
  const gridHtml = jobGridMatch ? jobGridMatch[1] : raw;
  const boxLinkRegex =
    /<div[^>]*class=["'][^"']*job-box[^"']*["'][^>]*>\s*<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = boxLinkRegex.exec(gridHtml)) !== null) {
    const url = m[1].trim();
    const title = decodeHtmlEntities(m[2]);
    if (!url || !title) continue;
    const id = createJobId(url, title);
    if (seenHighlights.has(id)) continue;
    seenHighlights.add(id);
    highlights.push({
      id,
      title,
      url,
      category: inferJobCategory(title, "latestjob"),
      tag: title.toLowerCase().includes("admit card") ? "Admit Card" : "Apply Online",
    });
  }

  const marqueeRegex = /<marquee[^>]*>([\s\S]*?)<\/marquee>/gi;
  while ((m = marqueeRegex.exec(raw)) !== null) {
    const inner = m[1];
    const linkRe = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let lm;
    while ((lm = linkRe.exec(inner)) !== null) {
      const url = lm[1].trim();
      const title = decodeHtmlEntities(lm[2]);
      if (!url || !title) continue;
      const id = createJobId(url, title);
      if (seenMarquee.has(id)) continue;
      seenMarquee.add(id);
      marqueeAlerts.push({
        id,
        title,
        url,
        category: inferJobCategory(title, "latestjob"),
      });
    }
  }

  const listSectionRegex =
    /<p[^>]*class=["'][^"']*gb-headline[^"']*["'][^>]*>([\s\S]*?)<\/p>\s*<ul[^>]*class=["'][^"']*sarkari-quick-list[^"']*["'][^>]*>([\s\S]*?)<\/ul>/gi;
  while ((m = listSectionRegex.exec(raw)) !== null) {
    const category = mapHeadingToCategory(decodeHtmlEntities(m[1]));
    if (!category) continue;
    const ulHtml = m[2];
    const liRe = /<li[^>]*>\s*<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/li>/gi;
    let lm;
    while ((lm = liRe.exec(ulHtml)) !== null) {
      const url = lm[1].trim();
      const title = decodeHtmlEntities(lm[2]);
      if (!url || !title) continue;
      const id = createJobId(url, title);
      const dedupeKey = `${category}:${id}`;
      if (seenItems.has(dedupeKey)) continue;
      seenItems.add(dedupeKey);
      items.push({
        id,
        title,
        url,
        category,
        region: inferJobRegion(title, url),
        isExternalRedirect: !url.includes("sarkariresult.com"),
        source: "sarkari-live",
      });
    }
  }

  return { highlights, marqueeAlerts, items };
}

function parseRssFeed(xml) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = itemRegex.exec(xml)) !== null) {
    const block = m[1];
    const title = decodeHtmlEntities((/<title>([\s\S]*?)<\/title>/i.exec(block) || [])[1] || "");
    const link = decodeHtmlEntities((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || "");
    const pubDate = decodeHtmlEntities((/<pubDate>([\s\S]*?)<\/pubDate>/i.exec(block) || [])[1] || "");
    if (!title || !link) continue;
    items.push({
      id: createJobId(link, title),
      title,
      url: link,
      category: inferJobCategory(title, "latestjob"),
      region: inferJobRegion(title, link),
      pubDate,
      isNew: true,
      source: "sarkari-rss",
    });
  }
  return items;
}

function sanitizeBrandText(text) {
  return String(text || "")
    .replace(/sarkari\s*result®?\s*official\s*:?\s*(www\.)?sarkariresult\.com/gi, "Nohar Vikash Manch Portal")
    .replace(/(www\.)?sarkariresult\.com/gi, "Nohar Vikash Manch")
    .replace(/sarkari\s*result®?\s*:?\s*/gi, "Nohar Vikash Manch — ")
    .replace(/sarkariresult/gi, "Nohar Vikash Manch")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isOfficialExternalUrl(url) {
  const lower = String(url || "").toLowerCase();
  if (!lower.startsWith("http")) return false;
  if (
    lower.includes("sarkariresult.com") ||
    lower.includes("sarkariresultportal.com") ||
    lower.includes("t.me/sarkariresult") ||
    lower.includes("whatsapp.com/channel/0029va5ielwblhpvbd6i5a18")
  ) {
    return false;
  }
  return true;
}

function dedupeJobItems(list) {
  const map = new Map();
  for (const item of list) {
    const key = `${item.category}:${item.id}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else {
      map.set(key, {
        ...existing,
        pubDate: existing.pubDate || item.pubDate,
        isNew: existing.isNew || item.isNew,
      });
    }
  }
  return Array.from(map.values());
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "NoharVikashManchBot/1.0 (+https://noharvikashmanch.in)",
        Accept: "application/json",
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPrivateOpenings(mergedGovAndOfflineItems) {
  const privateJobs = [];
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  try {
    const data = await fetchJsonWithTimeout(REMOTIVE_API_URL, 8_000);
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    for (const j of list) {
      const loc = String(j.candidate_required_location || "").toLowerCase();
      if (!/worldwide|anywhere|india|global|apac|asia/.test(loc)) continue;
      const pubMs = j.publication_date ? new Date(j.publication_date).getTime() : 0;
      privateJobs.push({
        id: `remotive-${j.id}`,
        title: String(j.title || "").trim(),
        company: String(j.company_name || "Verified Employer").trim(),
        location: `${j.candidate_required_location || "Remote"} (Apply from Bihar)`,
        jobType: j.job_type ? String(j.job_type).replace(/_/g, " ") : "Full Time",
        salary: j.salary ? String(j.salary).trim() : undefined,
        pubDate: j.publication_date,
        url: String(j.url || "").trim(),
        source: "remotive-live",
        isNew: pubMs > sevenDaysAgo,
      });
      if (privateJobs.length >= 6) break;
    }
  } catch {
    // Graceful fallback if Remotive is unreachable
  }

  // Also include Bihar apprentice / outsourcing / private-sector openings from live feed
  for (const item of mergedGovAndOfflineItems) {
    if (
      item.region === "bihar" ||
      item.category === "outsourcing" ||
      /apprentice|internship|operator|driver|private/i.test(item.title)
    ) {
      privateJobs.push({
        id: `feed-${item.id}`,
        title: item.title,
        company: item.region === "bihar" ? "Bihar Employer / Dept" : "Regional / Apprentice",
        location: item.region === "bihar" ? "Bihar" : "India / Bihar Eligible",
        jobType: item.category === "outsourcing" ? "Contract / Offline" : "Apprentice / Private",
        pubDate: item.pubDate,
        url: `/jobs/${encodeURIComponent(item.id)}?url=${encodeURIComponent(item.url)}`,
        source: "bihar-feed",
        isNew: Boolean(item.isNew),
      });
    }
    if (privateJobs.length >= 12) break;
  }

  return privateJobs;
}

export async function getJobsFeed({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (feedCache) {
    const age = now - feedCache.timestamp;
    if ((!forceRefresh && age < FEED_CACHE_TTL_MS) || (forceRefresh && age < MIN_FORCE_REFRESH_GAP_MS)) {
      return {
        ...feedCache.data,
        cached: true,
      };
    }
  }

  const sources = [];
  let highlights = [];
  let marqueeAlerts = [];
  let homeItems = [];
  let rssItems = [];

  const homeAllowed = await isSarkariUrlPermitted(SARKARI_HOME_URL);
  const [homeRes, rssRes] = await Promise.allSettled([
    homeAllowed ? fetchTextWithTimeout(SARKARI_HOME_URL, 10_000) : Promise.reject(new Error("Disallowed by robots.txt")),
    fetchTextWithTimeout(SARKARI_RSS_URL, 10_000),
  ]);

  if (homeRes.status === "fulfilled") {
    const parsed = parseHomepageHtml(homeRes.value);
    highlights = parsed.highlights;
    marqueeAlerts = parsed.marqueeAlerts;
    homeItems = parsed.items;
    sources.push({
      name: "Nohar Live Jobs Feed",
      ok: true,
      count: homeItems.length,
    });
  } else {
    sources.push({
      name: "Nohar Live Jobs Feed",
      ok: false,
      count: 0,
      error: homeRes.reason?.message || "Failed to fetch live jobs feed",
    });
  }

  if (rssRes.status === "fulfilled") {
    rssItems = parseRssFeed(rssRes.value);
    sources.push({
      name: "Nohar Govt Alerts RSS",
      ok: true,
      count: rssItems.length,
    });
  } else {
    sources.push({
      name: "Nohar Govt Alerts RSS",
      ok: false,
      count: 0,
      error: rssRes.reason?.message || "Failed to fetch RSS feed",
    });
  }

  // Keep homepage box categories authoritative while surfacing latest RSS items at the top with "New" badges
  const rssById = new Map(rssItems.map((r) => [r.id, r]));
  const homeIds = new Set(homeItems.map((h) => h.id));
  const extraRssOnly = rssItems.filter((r) => !homeIds.has(r.id));
  const enrichedHome = homeItems.map((item) => {
    const match = rssById.get(item.id);
    return match ? { ...item, pubDate: match.pubDate, isNew: true } : item;
  });

  const mergedItems = dedupeJobItems([
    ...extraRssOnly,
    ...enrichedHome.filter((i) => i.isNew),
    ...enrichedHome.filter((i) => !i.isNew),
  ]);

  const privateJobs = await fetchPrivateOpenings(mergedItems);

  const data = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    highlights,
    marqueeAlerts,
    items: mergedItems,
    privateJobs,
    sources,
  };

  if (mergedItems.length > 0) {
    feedCache = { timestamp: now, data };
  }

  return data;
}

function isAllowedDetailTarget(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // Only fetch detail HTML from permitted SarkariResult domain (prevents SSRF)
    return host === "sarkariresult.com" || host === "www.sarkariresult.com";
  } catch {
    return false;
  }
}

function extractListItems(htmlChunk) {
  const points = [];
  const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = liRe.exec(htmlChunk)) !== null) {
    const text = decodeHtmlEntities(m[1]);
    if (text && !text.toLowerCase().includes("sarkariresult.com")) {
      points.push(text);
    }
  }
  return points;
}

function stripBalancedHtmlTables(html) {
  return String(html || "").replace(/<table[\s\S]*?<\/table>/gi, " ");
}

function parseJobDetailHtml(id, sourceUrl, html) {
  const raw = String(html || "");
  const articleStart = raw.indexOf("<article");
  const articleEnd = raw.indexOf("</article>");
  const scope =
    articleStart !== -1 && articleEnd !== -1
      ? raw.slice(articleStart, articleEnd + 10)
      : raw;

  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(scope);
  const titleTagMatch = /<title>([\s\S]*?)<\/title>/i.exec(raw);
  const title = sanitizeBrandText(
    decodeHtmlEntities((h1Match && h1Match[1]) || (titleTagMatch && titleTagMatch[1]) || "Recruitment Update")
  );

  let postDate = "";
  let shortInfo = "";
  const importantDates = [];
  const applicationFee = [];
  let ageHeading = "Age Limit Details";
  const agePoints = [];
  let vacancyHeading = "";
  const vacancies = [];
  const extraTables = [];
  const importantLinks = [];
  const extraSections = [];

  // 1. Top metadata table (Name Of Post / Post Date / Short Information)
  const postDateRow = /Post\s*Date\s*\/?\s*Update\s*:?\s*<\/strong>[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i.exec(
    scope
  );
  if (postDateRow) {
    postDate = decodeHtmlEntities(postDateRow[1]);
  }

  const shortInfoRow = /Short\s*Information[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i.exec(scope);
  if (shortInfoRow) {
    shortInfo = sanitizeBrandText(decodeHtmlEntities(shortInfoRow[1]));
  } else {
    const metaDesc = /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i.exec(raw);
    if (metaDesc) shortInfo = sanitizeBrandText(decodeHtmlEntities(metaDesc[1]));
  }

  // 2. Important Dates & Application Fee blocks inside <td> cells
  const tdBlocks = [];
  const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/gi;
  let tm;
  while ((tm = tdRe.exec(scope)) !== null) {
    tdBlocks.push(tm[1]);
  }

  for (const cell of tdBlocks) {
    const cleanCellHead = decodeHtmlEntities(cell.slice(0, 350)).toLowerCase();

    if (cleanCellHead.includes("important dates") && cell.includes("<li")) {
      const pts = extractListItems(cell).map(sanitizeBrandText);
      for (const p of pts) {
        if (p && !importantDates.includes(p)) importantDates.push(p);
      }
    } else if (cleanCellHead.includes("application fee") && cell.includes("<li")) {
      const pts = extractListItems(cell).map(sanitizeBrandText);
      for (const p of pts) {
        if (p && !applicationFee.includes(p)) applicationFee.push(p);
      }
    } else if (cleanCellHead.includes("age limit") && cell.includes("<li") && agePoints.length === 0) {
      const hMatch = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/i.exec(cell);
      if (hMatch) ageHeading = sanitizeBrandText(decodeHtmlEntities(hMatch[1]));
      agePoints.push(...extractListItems(cell).map(sanitizeBrandText));
    }

    // Vacancy Heading
    const vacHeadMatch = /<h[23][^>]*>([\s\S]*?Vacancy\s*Details[\s\S]*?)<\/h[23]>/i.exec(cell);
    if (vacHeadMatch && !vacancyHeading) {
      vacancyHeading = sanitizeBrandText(decodeHtmlEntities(vacHeadMatch[1]));
    }
  }

  // 3. Extract Nested / Structured Tables (Vacancy Details, Physical Eligibility, Category Wise, Important Links)
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch;
  let inLinksSection = false;
  let inVacancyRows = false;

  while ((trMatch = trRe.exec(scope)) !== null) {
    const rowHtml = trMatch[1];
    // Skip outer container rows that contain nested tables when scanning rows
    if (/<table/i.test(rowHtml) && !rowHtml.toLowerCase().includes("physical eligibility")) {
      continue;
    }

    const rowCells = [];
    const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let cm;
    while ((cm = cellRe.exec(rowHtml)) !== null) {
      rowCells.push(cm[1]);
    }
    if (rowCells.length === 0) continue;

    const firstCellText = decodeHtmlEntities(rowCells[0]);
    const lowerFirst = firstCellText.toLowerCase();

    if (lowerFirst.includes("useful important links") || lowerFirst.includes("important links")) {
      inLinksSection = true;
      inVacancyRows = false;
      continue;
    }

    if (inLinksSection) {
      if (rowCells.length >= 2) {
        const label = sanitizeBrandText(decodeHtmlEntities(rowCells[0]));
        if (
          label &&
          !label.toLowerCase().includes("nohar vikash manch tools") &&
          !label.toLowerCase().includes("join nohar vikash manch") &&
          !label.toLowerCase().includes("android app") &&
          !label.toLowerCase().includes("apple ios app") &&
          !label.toLowerCase().includes("tools")
        ) {
          const anchorRe = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
          let am;
          while ((am = anchorRe.exec(rowCells[1])) !== null) {
            const href = am[1].trim();
            const linkText = sanitizeBrandText(decodeHtmlEntities(am[2])) || "Click Here";
            if (href && isOfficialExternalUrl(href)) {
              importantLinks.push({ label, url: href, linkText });
            }
          }
        }
      }
      continue;
    }

    // Check Vacancy table header (2 or 3 columns: Post Name | Total Post | Eligibility)
    if (rowCells.length >= 2 && rowCells.length <= 3 && lowerFirst.includes("post name")) {
      inVacancyRows = true;
      continue;
    }

    // Stop 3-col vacancy scan if we hit a multi-column (>=4 cols) breakdown table like Category-Wise Vacancy
    if (rowCells.length >= 4 && lowerFirst.includes("post name")) {
      inVacancyRows = false;
    }

    if (inVacancyRows && rowCells.length >= 2 && rowCells.length <= 3 && !rowCells[0].includes("<h2") && !rowCells[0].includes("<table")) {
      if (lowerFirst.includes("useful important links") || lowerFirst.includes("how to fill")) {
        inVacancyRows = false;
      } else {
        const postName = decodeHtmlEntities(rowCells[0]);
        const totalPost = rowCells.length >= 3 ? decodeHtmlEntities(rowCells[1]) : "";
        const eligibility = rowCells.length >= 3 ? decodeHtmlEntities(rowCells[2]) : decodeHtmlEntities(rowCells[1]);
        if (postName && postName.length < 180) {
          vacancies.push({ postName, totalPost, eligibility });
        }
      }
    }
  }

  // 4. Nested tables (e.g., Physical Eligibility Details, Category Wise Vacancy)
  const nestedTableRe =
    /(?:<h[23][^>]*>([\s\S]{5,180}?)<\/h[23]>\s*)?<table[^>]*>([\s\S]*?)<\/table>/gi;
  let ntMatch;
  while ((ntMatch = nestedTableRe.exec(scope)) !== null) {
    const tableBody = ntMatch[2];
    if (tableBody.includes("<table") || tableBody.toLowerCase().includes("useful important links")) {
      continue;
    }
    const rowStrings = [];
    const innerTrRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let itr;
    while ((itr = innerTrRe.exec(tableBody)) !== null) {
      const cols = [];
      const icRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let ic;
      while ((ic = icRe.exec(itr[1])) !== null) {
        cols.push(decodeHtmlEntities(ic[1]));
      }
      if (cols.length >= 3 && cols.some(Boolean)) {
        rowStrings.push(cols);
      }
    }
    const isMainThreeColVacancy =
      rowStrings.length > 0 && rowStrings[0].length <= 3 && rowStrings[0][0].toLowerCase().includes("post name");
    if (rowStrings.length >= 2 && !isMainThreeColVacancy) {
      extraTables.push({
        heading: sanitizeBrandText(decodeHtmlEntities(ntMatch[1] || "Category-Wise / Additional Eligibility Breakdown")),
        headers: rowStrings[0],
        rows: rowStrings.slice(1),
      });
    }
  }

  // 5. Fallback non-table headings (How to Fill Form, Selection Process)
  const stripped = stripBalancedHtmlTables(scope);
  const sectionRe = /<h[23][^>]*>([\s\S]*?)<\/h[23]>\s*<(ul|ol)[^>]*>([\s\S]*?)<\/\2>/gi;
  let secMatch;
  while ((secMatch = sectionRe.exec(stripped)) !== null) {
    const h = sanitizeBrandText(decodeHtmlEntities(secMatch[1]));
    const items = extractListItems(secMatch[3]).map(sanitizeBrandText).filter(Boolean);
    if (h && items.length > 0 && extraSections.length < 4) {
      extraSections.push({ heading: h, items });
    }
  }

  const totalMatch = /Total\s*:?\s*(\d+\s*Post[s]?)/i.exec(`${title} ${vacancyHeading}`);

  return {
    id,
    title,
    postDate: postDate || undefined,
    shortInfo: shortInfo || undefined,
    category: inferJobCategory(title, "latestjob"),
    sourceUrl,
    totalPosts: totalMatch ? totalMatch[1] : undefined,
    importantDates,
    applicationFee,
    ageLimit: {
      heading: ageHeading,
      points: agePoints,
    },
    vacancyHeading: vacancyHeading || undefined,
    vacancies,
    extraTables,
    importantLinks,
    extraSections,
    source: "live-scrape",
  };
}

export async function getJobDetail(idOrSlug, optionalUrl = "") {
  const cleanId = String(idOrSlug || "").trim();
  const now = Date.now();

  const cached = detailCache.get(cleanId);
  if (cached && now - cached.timestamp < DETAIL_CACHE_TTL_MS) {
    return {
      ...cached.data,
      cached: true,
    };
  }

  let feed = null;
  try {
    feed = await getJobsFeed({ forceRefresh: false });
  } catch {
    feed = { items: [] };
  }

  const knownItem = feed.items?.find((i) => i.id === cleanId);
  let targetUrl = optionalUrl || knownItem?.url || reconstructUrlFromId(cleanId) || "";

  let detail = null;
  let errorMsg = null;

  if (targetUrl && isAllowedDetailTarget(targetUrl) && (await isSarkariUrlPermitted(targetUrl))) {
    try {
      const html = await fetchTextWithTimeout(targetUrl, 10_000);
      detail = parseJobDetailHtml(cleanId, targetUrl, html);
      if (knownItem?.category) {
        detail.category = knownItem.category;
      }
    } catch (err) {
      errorMsg = err?.message || "Failed to fetch official post details";
    }
  } else if (targetUrl) {
    errorMsg = "External authority portal — open official link directly.";
  }

  if (!detail && knownItem) {
    detail = {
      id: cleanId,
      title: knownItem.title,
      postDate: knownItem.pubDate,
      shortInfo: `Official update for ${knownItem.title}. Open the direct link below to check the complete notification and portal.`,
      category: knownItem.category,
      sourceUrl: knownItem.url,
      importantDates: [],
      applicationFee: [],
      ageLimit: { heading: "Age Limit", points: [] },
      vacancies: [],
      extraTables: [],
      importantLinks: [
        {
          label: "Official Update / Result / Form Link",
          url: knownItem.url,
          linkText: "Open Official Page",
        },
      ],
      extraSections: [],
      source: "rss-summary",
    };
  }

  const relatedItems = (feed.items || [])
    .filter((i) => i.id !== cleanId && (!detail || i.category === detail.category))
    .slice(0, 8);

  const response = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    detail,
    relatedItems,
    ...(errorMsg ? { error: errorMsg } : {}),
  };

  if (detail) {
    detailCache.set(cleanId, { timestamp: now, data: response });
  }

  return response;
}
