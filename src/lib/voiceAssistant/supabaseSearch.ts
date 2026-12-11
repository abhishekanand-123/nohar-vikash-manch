import { supabase } from "@/integrations/supabase/client";
import { fetchVillageServices, VillageService } from "@/lib/servicesApi";
import {
  fetchLekhaJokhaEvents,
  fetchLekhaJokhaRecords,
  LekhaJokhaEvent,
  LekhaJokhaRecord,
} from "@/lib/lekhaJokhaApi";
import {
  ADMIN_PAGE_TARGETS,
  PUBLIC_PAGE_TARGETS,
  detectBroadCategoryIntent,
  detectComplaintCategoryHint,
  detectVoiceAction,
} from "./knowledgeBase";
import { ParsedVoiceQuery, parseVoiceQuery, scoreMatch } from "./textMatcher";
import { VoicePageTarget, VoiceQueryResponse, VoiceResultKind, VoiceSearchResult } from "./types";
import { getBlogPath } from "@/lib/blogSlug";

interface SupabaseSnapshot {
  fetchedAt: number;
  isAuthenticated: boolean;
  blogs: Array<{
    id: string;
    title: string;
    content: string | null;
    image: string | null;
    category: string | null;
    tags: string[] | null;
    highlights: string[] | null;
    location: string | null;
    festival_date: string | null;
    created_at: string;
  }>;
  events: Array<{
    id: string;
    title: string;
    description: string | null;
    date: string | null;
    image: string | null;
    created_at: string;
  }>;
  members: Array<{
    id: string;
    name: string;
    role: string | null;
    image: string | null;
    created_at: string;
  }>;
  sports: Array<{
    id: string;
    title: string;
    description: string | null;
    sport_type: string | null;
    status: string | null;
    event_date: string | null;
    image: string | null;
    created_at: string;
  }>;
  gallery: Array<{
    id: string;
    title: string | null;
    category: string | null;
    image: string;
    created_at: string;
  }>;
  videos: Array<{
    id: string;
    title: string;
    description: string | null;
    placement: string;
    page_key: string | null;
    blog_id: string | null;
    created_at: string;
  }>;
  heritage: Array<{
    id: string;
    title: string;
    description: string;
    badge: string | null;
    image: string | null;
  }>;
  donations: Array<{
    id: string;
    name: string | null;
    amount: number | null;
    message: string | null;
    created_at: string;
  }>;
  services: VillageService[];
  lekhaRecords: LekhaJokhaRecord[];
  lekhaEvents: LekhaJokhaEvent[];
  complaints: Array<{
    id: string;
    name: string;
    category: string | null;
    message: string;
    status: string | null;
    created_at: string;
  }>;
}

const CACHE_TTL_MS = 60_000;
let cachedSnapshot: SupabaseSnapshot | null = null;

function stripHtml(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function clearVoiceSearchCache() {
  cachedSnapshot = null;
}

export async function getSearchSnapshot(isAuthenticated: boolean): Promise<SupabaseSnapshot> {
  if (
    cachedSnapshot &&
    cachedSnapshot.isAuthenticated === isAuthenticated &&
    Date.now() - cachedSnapshot.fetchedAt < CACHE_TTL_MS
  ) {
    return cachedSnapshot;
  }

  const [
    blogsRes,
    eventsRes,
    membersRes,
    sportsRes,
    galleryRes,
    videosRes,
    heritageRes,
    donationsRes,
    servicesRes,
    lekhaRecordsRes,
    lekhaEventsRes,
    complaintsRes,
  ] = await Promise.allSettled([
    supabase
      .from("blogs")
      .select("id,title,content,image,category,tags,highlights,location,festival_date,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("events")
      .select("id,title,description,date,image,created_at")
      .order("date", { ascending: false })
      .limit(60),
    supabase
      .from("members")
      .select("id,name,role,image,created_at")
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("sports")
      .select("id,title,description,sport_type,status,event_date,image,created_at")
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("gallery")
      .select("id,title,category,image,created_at")
      .order("created_at", { ascending: false })
      .limit(80),
    supabase
      .from("videos")
      .select("id,title,description,placement,page_key,blog_id,created_at")
      .order("sort_order", { ascending: true })
      .limit(60),
    supabase
      .from("village_heritage")
      .select("id,title,description,badge,image")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .limit(40),
    supabase
      .from("donations")
      .select("id,name,amount,message,created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    fetchVillageServices(),
    fetchLekhaJokhaRecords(),
    fetchLekhaJokhaEvents(),
    isAuthenticated
      ? supabase
          .from("contact_messages" as any)
          .select("id,name,category,message,status,created_at")
          .order("created_at", { ascending: false })
          .limit(40)
      : Promise.resolve({ data: [] }),
  ]);

  const snapshot: SupabaseSnapshot = {
    fetchedAt: Date.now(),
    isAuthenticated,
    blogs: blogsRes.status === "fulfilled" && Array.isArray(blogsRes.value.data) ? blogsRes.value.data : [],
    events: eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value.data) ? eventsRes.value.data : [],
    members: membersRes.status === "fulfilled" && Array.isArray(membersRes.value.data) ? membersRes.value.data : [],
    sports: sportsRes.status === "fulfilled" && Array.isArray(sportsRes.value.data) ? sportsRes.value.data : [],
    gallery: galleryRes.status === "fulfilled" && Array.isArray(galleryRes.value.data) ? galleryRes.value.data : [],
    videos: videosRes.status === "fulfilled" && Array.isArray(videosRes.value.data) ? videosRes.value.data : [],
    heritage:
      heritageRes.status === "fulfilled" && Array.isArray(heritageRes.value.data) ? heritageRes.value.data : [],
    donations:
      donationsRes.status === "fulfilled" && Array.isArray(donationsRes.value.data) ? donationsRes.value.data : [],
    services:
      servicesRes.status === "fulfilled" && Array.isArray(servicesRes.value)
        ? servicesRes.value.filter((s) => s.is_active !== false)
        : [],
    lekhaRecords:
      lekhaRecordsRes.status === "fulfilled" && Array.isArray(lekhaRecordsRes.value)
        ? lekhaRecordsRes.value.filter((r) => r.is_active !== false)
        : [],
    lekhaEvents:
      lekhaEventsRes.status === "fulfilled" && Array.isArray(lekhaEventsRes.value)
        ? lekhaEventsRes.value.filter((e) => e.is_active !== false)
        : [],
    complaints:
      complaintsRes.status === "fulfilled" && Array.isArray((complaintsRes.value as any)?.data)
        ? (complaintsRes.value as any).data
        : [],
  };

  cachedSnapshot = snapshot;
  return snapshot;
}

function scorePages(
  parsed: ParsedVoiceQuery,
  isAdminOrEditor: boolean,
  complaintHint: string | null
): VoiceSearchResult[] {
  const targets: VoicePageTarget[] = isAdminOrEditor
    ? [...PUBLIC_PAGE_TARGETS, ...ADMIN_PAGE_TARGETS]
    : PUBLIC_PAGE_TARGETS;

  const scored: VoiceSearchResult[] = [];
  for (const page of targets) {
    const score = scoreMatch(parsed, {
      primaryText: `${page.titleHi} ${page.titleEn}`,
      secondaryText: `${page.descriptionHi} ${page.descriptionEn}`,
      keywords: page.keywords,
    });

    if (score >= 24) {
      let url = page.path;
      if (page.id === "page-contact" && complaintHint) {
        url = `/contact?category=${encodeURIComponent(complaintHint)}`;
      }
      scored.push({
        id: page.id,
        kind: "page",
        title: page.titleHi,
        subtitle: page.titleEn,
        snippet: page.descriptionHi,
        url,
        badge: page.badge,
        score: score + (parsed.hasNavVerb ? 12 : 0),
      });
    }
  }
  return scored;
}

function buildSupabaseItems(
  snapshot: SupabaseSnapshot,
  parsed: ParsedVoiceQuery,
  broadKind: VoiceResultKind | null
): VoiceSearchResult[] {
  const results: VoiceSearchResult[] = [];
  const pushIfMatched = (item: VoiceSearchResult, minScore = 22) => {
    if (item.score >= minScore) {
      results.push(item);
    }
  };

  const blogPathById = new Map(snapshot.blogs.map((b) => [b.id, getBlogPath(b, snapshot.blogs)]));

  // 1. Blogs / Village News & Community Posts
  snapshot.blogs.forEach((b, index) => {
    const plain = stripHtml(b.content);
    let score = scoreMatch(parsed, {
      primaryText: b.title,
      secondaryText: `${b.category ?? ""} ${b.location ?? ""} ${b.festival_date ?? ""} ${plain.slice(0, 350)}`,
      keywords: [...(b.tags ?? []), ...(b.highlights ?? []), b.category ?? "", "news", "post", "blog", "समाचार"],
    });
    if (broadKind === "blog" && score < 24) {
      score = Math.max(score, 32 - index);
    }
    pushIfMatched({
      id: `blog-${b.id}`,
      kind: "blog",
      title: b.title,
      subtitle: [b.category || "सामुदायिक पोस्ट", b.festival_date || new Date(b.created_at).toLocaleDateString("en-IN")].filter(Boolean).join(" • "),
      snippet: plain.slice(0, 120),
      url: blogPathById.get(b.id) || getBlogPath(b, snapshot.blogs),
      image: b.image,
      badge: "पोस्ट / समाचार",
      score,
    });
  });

  // 2. Events
  snapshot.events.forEach((e, index) => {
    const plain = stripHtml(e.description);
    let score = scoreMatch(parsed, {
      primaryText: e.title,
      secondaryText: `${e.date ?? ""} ${plain.slice(0, 260)}`,
      keywords: ["event", "events", "कार्यक्रम", "आयोजन"],
    });
    if (broadKind === "event" && score < 24) {
      score = Math.max(score, 34 - index);
    }
    pushIfMatched({
      id: `event-${e.id}`,
      kind: "event",
      title: e.title,
      subtitle: e.date ? new Date(e.date).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" }) : "आगामी आयोजन",
      snippet: plain.slice(0, 110),
      url: "/festivals#village-events",
      image: e.image,
      badge: "कार्यक्रम • Event",
      score,
    });
  });

  // 3. Committee Members
  snapshot.members.forEach((m, index) => {
    let score = scoreMatch(parsed, {
      primaryText: m.name,
      secondaryText: m.role ?? "सदस्य",
      keywords: ["member", "members", "सदस्य", "समिति", "team"],
    });
    if (broadKind === "member" && score < 24) {
      score = Math.max(score, 32 - Math.min(index, 12));
    }
    pushIfMatched({
      id: `member-${m.id}`,
      kind: "member",
      title: m.name,
      subtitle: m.role || "नोहर विकास युवक संघ सदस्य",
      url: "/about#members",
      image: m.image,
      badge: "सदस्य • Member",
      score,
    });
  });

  // 4. Gram Udyog Services (Workers, Teachers, Mistri, Electricians, etc.)
  snapshot.services.forEach((s, index) => {
    let score = scoreMatch(parsed, {
      primaryText: `${s.name} — ${s.category}`,
      secondaryText: `${s.skill ?? ""} ${s.address ?? ""} ${s.description ?? ""} ${s.phone}`,
      keywords: ["gram udyog", "service", "ग्राम उद्योग", "सेवा", s.category],
    });
    if (broadKind === "service" && score < 24) {
      score = Math.max(score, 30 - index);
    }
    pushIfMatched({
      id: `service-${s.id}`,
      kind: "service",
      title: s.name,
      subtitle: `${s.category}${s.phone ? ` • 📞 ${s.phone}` : ""}`,
      snippet: s.skill || s.address || s.description || "",
      url: `/gram-udyog?q=${encodeURIComponent(s.name)}`,
      image: s.image,
      badge: "ग्राम उद्योग",
      score,
    });
  });

  // 5. Sports
  snapshot.sports.forEach((sp, index) => {
    const plain = stripHtml(sp.description);
    let score = scoreMatch(parsed, {
      primaryText: sp.title,
      secondaryText: `${sp.sport_type ?? ""} ${sp.status ?? ""} ${sp.event_date ?? ""} ${plain.slice(0, 200)}`,
      keywords: ["sports", "खेल", "cricket", "टूर्नामेंट", sp.sport_type ?? ""],
    });
    if (broadKind === "sport" && score < 24) {
      score = Math.max(score, 32 - index);
    }
    pushIfMatched({
      id: `sport-${sp.id}`,
      kind: "sport",
      title: sp.title,
      subtitle: [sp.sport_type, sp.status, sp.event_date].filter(Boolean).join(" • "),
      snippet: plain.slice(0, 110),
      url: "/sports",
      image: sp.image,
      badge: "खेल क्लब",
      score,
    });
  });

  // 6. Gallery
  snapshot.gallery.forEach((g, index) => {
    let score = scoreMatch(parsed, {
      primaryText: g.title || g.category || "गाँव की तस्वीर",
      secondaryText: g.category ?? "",
      keywords: ["gallery", "photo", "फोटो", "तस्वीर", "गैलरी", g.category ?? ""],
    });
    if (broadKind === "gallery" && score < 24 && index < 4) {
      score = Math.max(score, 28 - index);
    }
    pushIfMatched({
      id: `gallery-${g.id}`,
      kind: "gallery",
      title: g.title || "गाँव की झलक",
      subtitle: g.category || "फोटो गैलरी",
      url: "/gallery",
      image: g.image,
      badge: "गैलरी • Photo",
      score,
    });
  });

  // 7. Videos
  snapshot.videos.forEach((v, index) => {
    let score = scoreMatch(parsed, {
      primaryText: v.title || "वीडियो",
      secondaryText: v.description ?? "",
      keywords: ["video", "वीडियो", "झांकी", v.placement, v.page_key ?? ""],
    });
    if (broadKind === "video" && score < 24 && index < 4) {
      score = Math.max(score, 28 - index);
    }
    const videoUrl =
      v.placement === "ramnavami"
        ? "/ramnavami"
        : v.blog_id
        ? blogPathById.get(v.blog_id) || `/festivals/${v.blog_id}`
        : "/videos";
    pushIfMatched({
      id: `video-${v.id}`,
      kind: "video",
      title: v.title || "सामुदायिक वीडियो",
      subtitle: v.placement === "ramnavami" ? "रामनवमी वीडियो" : "वीडियो गैलरी",
      snippet: v.description?.slice(0, 100),
      url: videoUrl,
      badge: "वीडियो • Video",
      score,
    });
  });

  // 8. Heritage
  snapshot.heritage.forEach((h, index) => {
    const plain = stripHtml(h.description);
    let score = scoreMatch(parsed, {
      primaryText: h.title,
      secondaryText: `${h.badge ?? ""} ${plain.slice(0, 220)}`,
      keywords: ["heritage", "धरोहर", "बरगद", "मंदिर", h.badge ?? ""],
    });
    if (broadKind === "heritage" && score < 24) {
      score = Math.max(score, 30 - index);
    }
    pushIfMatched({
      id: `heritage-${h.id}`,
      kind: "heritage",
      title: h.title,
      subtitle: h.badge || "गाँव की धरोहर",
      snippet: plain.slice(0, 110),
      url: "/#home-heritage",
      image: h.image,
      badge: "धरोहर • Heritage",
      score,
    });
  });

  // 9. Lekha Jokha PDFs & Events
  snapshot.lekhaRecords.forEach((r, index) => {
    let score = scoreMatch(parsed, {
      primaryText: `${r.title} (${r.year})`,
      secondaryText: `${r.category} ${r.description ?? ""}`,
      keywords: ["lekha jokha", "report", "audit", "pdf", "हिसाब", "लेखा", r.year],
    });
    if (broadKind === "lekha_record" && score < 24 && index < 4) {
      score = Math.max(score, 30 - index);
    }
    pushIfMatched({
      id: `lekha-rec-${r.id}`,
      kind: "lekha_record",
      title: `${r.title} (${r.year})`,
      subtitle: r.category,
      snippet: r.description || "वार्षिक आय-व्यय एवं ऑडिट रिपोर्ट",
      url: "/lekha-jokha",
      badge: "लेखा-जोखा PDF",
      score,
    });
  });

  snapshot.lekhaEvents.forEach((ev, index) => {
    let score = scoreMatch(parsed, {
      primaryText: `${ev.event_name} (${ev.year})`,
      secondaryText: `${ev.category} ${ev.organizer ?? ""} ${ev.highlights ?? ""} ${ev.description ?? ""}`,
      keywords: ["lekha", "hisab", "कार्यक्रम", "आय-व्यय", ev.year, ev.category],
    });
    if ((broadKind === "lekha_record" || broadKind === "event") && score < 24 && index < 3) {
      score = Math.max(score, 26 - index);
    }
    pushIfMatched({
      id: `lekha-ev-${ev.id}`,
      kind: "lekha_event",
      title: `${ev.event_name} (${ev.year})`,
      subtitle: `${ev.category} • आय ₹${ev.total_income} / व्यय ₹${ev.total_expense}`,
      snippet: ev.highlights || ev.description || "",
      url: "/lekha-jokha",
      image: ev.image_url,
      badge: "कार्यक्रम हिसाब",
      score,
    });
  });

  // 10. Donations
  snapshot.donations.forEach((d, index) => {
    if (!d.name) return;
    let score = scoreMatch(parsed, {
      primaryText: d.name,
      secondaryText: d.message ?? "",
      keywords: ["donation", "donor", "दान", "सहयोग"],
    });
    if (broadKind === "donation" && score < 24 && index < 4) {
      score = Math.max(score, 27 - index);
    }
    pushIfMatched({
      id: `donation-${d.id}`,
      kind: "donation",
      title: `${d.name}${d.amount ? ` — ₹${d.amount}` : ""}`,
      subtitle: "दानदाता / सहयोग",
      snippet: d.message || "",
      url: "/donation",
      badge: "दान • Donation",
      score,
    });
  });

  // 11. Complaints / Contact Messages (only available when authenticated as admin/editor)
  snapshot.complaints.forEach((c, index) => {
    let score = scoreMatch(parsed, {
      primaryText: `${c.category || "शिकायत"} — ${c.name}`,
      secondaryText: `${c.message} ${c.status ?? ""}`,
      keywords: ["complaint", "शिकायत", "समस्या", "संपर्क", c.status ?? ""],
    });
    if (broadKind === "complaint" && score < 24 && index < 5) {
      score = Math.max(score, 34 - index);
    }
    pushIfMatched({
      id: `complaint-${c.id}`,
      kind: "complaint",
      title: c.category || "नागरिक शिकायत / संदेश",
      subtitle: `${c.name} • स्थिति: ${c.status || "new"}`,
      snippet: c.message.slice(0, 120),
      url: "/admin/dashboard",
      badge: "शिकायत • Complaint",
      score,
    });
  });

  return results;
}

export async function executeVoiceQuery(
  rawQuery: string,
  options: { isAuthenticated?: boolean; isAdminOrEditor?: boolean } = {}
): Promise<VoiceQueryResponse> {
  const parsed = parseVoiceQuery(rawQuery);
  const action = detectVoiceAction(parsed);

  if (action) {
    return {
      rawQuery,
      cleanedQuery: parsed.cleaned,
      intent: "action",
      action,
      autoNavigateTo: null,
      results: [],
      replyHi: action.labelHi,
      replyEn: action.labelEn,
    };
  }

  const broadKind = detectBroadCategoryIntent(parsed);
  const complaintHint = detectComplaintCategoryHint(parsed);
  const snapshot = await getSearchSnapshot(Boolean(options.isAuthenticated));

  const pageResults = scorePages(parsed, Boolean(options.isAdminOrEditor), complaintHint);
  const itemResults = buildSupabaseItems(snapshot, parsed, broadKind);

  // Merge and sort by score descending, breaking ties with pages slightly favored on nav verbs
  const combined = [...pageResults, ...itemResults]
    .sort((a, b) => b.score - a.score)
    .slice(0, 14);

  const top = combined[0];
  const second = combined[1];

  let autoNavigateTo: VoiceSearchResult | null = null;
  let intent: VoiceQueryResponse["intent"] = parsed.hasNavVerb ? "navigate" : "search";

  if (top) {
    const isClearPageCommand =
      top.kind === "page" &&
      (parsed.hasNavVerb || (parsed.tokens.length <= 3 && top.score >= 55 && (!second || top.score >= second.score)));

    const isStrongSingleMatch =
      top.score >= 85 && (!second || top.score - second.score >= 20);

    const isDirectExplicitNavItem =
      parsed.hasNavVerb && top.score >= 45;

    if (isClearPageCommand || isStrongSingleMatch || isDirectExplicitNavItem) {
      autoNavigateTo = top;
      intent = "navigate";
    }
  }

  // If user asked for a filtered topic on festivals or gram-udyog and auto-navigating to the page,
  // append ?q= when there's a specific non-generic search token
  if (autoNavigateTo && autoNavigateTo.kind === "page" && parsed.tokens.length > 0 && !broadKind) {
    if (autoNavigateTo.url === "/festivals") {
      autoNavigateTo = {
        ...autoNavigateTo,
        url: `/festivals?q=${encodeURIComponent(parsed.cleaned)}`,
      };
    } else if (autoNavigateTo.url === "/gram-udyog") {
      autoNavigateTo = {
        ...autoNavigateTo,
        url: `/gram-udyog?q=${encodeURIComponent(parsed.cleaned)}`,
      };
    }
  }

  let replyHi = "";
  let replyEn = "";

  if (combined.length === 0) {
    replyHi = `"${rawQuery}" से जुड़ा कोई सटीक परिणाम नहीं मिला। कृपया दूसरे शब्दों में बोलें या लिखें।`;
    replyEn = `No exact matches found for "${rawQuery}". Try another keyword or open a section below.`;
  } else if (autoNavigateTo) {
    replyHi = `${autoNavigateTo.title} पर ले जा रहे हैं।`;
    replyEn = `Opening ${autoNavigateTo.subtitle || autoNavigateTo.title}.`;
  } else {
    replyHi = `"${parsed.cleaned}" के लिए ${combined.length} परिणाम मिले हैं।`;
    replyEn = `Found ${combined.length} matching results for "${parsed.cleaned}".`;
  }

  return {
    rawQuery,
    cleanedQuery: parsed.cleaned,
    intent,
    detectedCategory: broadKind,
    autoNavigateTo,
    results: combined,
    replyHi,
    replyEn,
  };
}
