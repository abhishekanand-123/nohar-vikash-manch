import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  CalendarClock,
  Camera,
  CheckCircle2,
  Code2,
  ExternalLink,
  Newspaper,
  Radio,
  RefreshCw,
  Search,
  Trophy,
  Video,
} from "lucide-react";
import PageBanner from "@/components/layout/PageBanner";
import SEO from "@/components/common/SEO";
import CricketMatchCard from "@/components/cricket/CricketMatchCard";
import HtmlCarouselParserModal from "@/components/cricket/HtmlCarouselParserModal";
import {
  clearHtmlParsedMatches,
  fetchCricketDashboard,
  fetchVillageCricketMedia,
  formatMatchDateTimeIST,
  loadHtmlParsedMatches,
  saveHtmlParsedMatches,
  VillageCricketMedia,
} from "@/lib/cricket/cricketApi";
import {
  CricketFeedResponse,
  CricketMatch,
  CricketMatchCategory,
  CricketMatchFormat,
  CricketMatchState,
} from "@/lib/cricket/types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type StateFilter = "all" | CricketMatchState | "village";
type FormatFilter = "ALL" | CricketMatchFormat;
type CategoryFilter = "all" | CricketMatchCategory;

export default function CricketScores() {
  const [feed, setFeed] = useState<CricketFeedResponse | null>(null);
  const [villageMedia, setVillageMedia] = useState<VillageCricketMedia>({ photos: [], videos: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [formatFilter, setFormatFilter] = useState<FormatFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(15);
  const [parserOpen, setParserOpen] = useState(false);
  const [hasParsedHtml, setHasParsedHtml] = useState(() => loadHtmlParsedMatches().length > 0);
  const [updatedMatchIds, setUpdatedMatchIds] = useState<Set<string>>(() => new Set());
  const prevScoresRef = useRef<Map<string, string>>(new Map());

  const loadData = useCallback(async (forceRefresh = false, signal?: AbortSignal) => {
    try {
      if (forceRefresh) setRefreshing(true);
      setErrorMsg(null);

      const data = await fetchCricketDashboard({ forceRefresh, signal });

      const changed = new Set<string>();
      const nextMap = new Map<string, string>();
      for (const m of data.matches) {
        const sig = `${m.teams[0].score?.raw ?? ""}|${m.teams[1].score?.raw ?? ""}|${m.statusText}`;
        nextMap.set(m.id, sig);
        const prev = prevScoresRef.current.get(m.id);
        if (prev && prev !== sig) {
          changed.add(m.id);
        }
      }
      prevScoresRef.current = nextMap;
      if (changed.size > 0) {
        setUpdatedMatchIds(changed);
        window.setTimeout(() => setUpdatedMatchIds(new Set()), 4000);
      }

      setFeed(data);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setErrorMsg(err?.message || "Could not load cricket scores right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(false, controller.signal);
    void fetchVillageCricketMedia().then(setVillageMedia).catch(() => {});
    return () => controller.abort();
  }, [loadData]);

  useEffect(() => {
    if (autoRefreshSec <= 0) return;
    const id = window.setInterval(() => {
      void loadData(true);
    }, autoRefreshSec * 1000);
    return () => window.clearInterval(id);
  }, [autoRefreshSec, loadData]);

  const matches = useMemo(() => feed?.matches ?? [], [feed]);

  const counts = useMemo(() => {
    return {
      all: matches.length,
      live: matches.filter((m) => m.state === "live").length,
      upcoming: matches.filter((m) => m.state === "upcoming").length,
      completed: matches.filter((m) => m.state === "completed").length,
      village: matches.filter((m) => m.source === "village-db").length,
    };
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (stateFilter === "village" && m.source !== "village-db") return false;
      if (stateFilter !== "all" && stateFilter !== "village" && m.state !== stateFilter) return false;
      if (formatFilter !== "ALL" && m.format !== formatFilter) return false;
      if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = `${m.title} ${m.seriesName} ${m.venue ?? ""} ${m.city ?? ""} ${m.teams[0].name} ${m.teams[1].name} ${m.teams[0].shortName} ${m.teams[1].shortName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [matches, stateFilter, formatFilter, categoryFilter, searchQuery]);

  const upcomingSchedule = useMemo(
    () => matches.filter((m) => m.state === "upcoming").slice(0, 10),
    [matches]
  );

  const newsWithThumbs = useMemo(
    () => (feed?.news ?? []).filter((n) => Boolean(n.thumbnailUrl)).slice(0, 6),
    [feed]
  );

  const topStories = newsWithThumbs.length > 0 ? newsWithThumbs : (feed?.news ?? []).slice(0, 6);

  const seoDescription = useMemo(() => {
    const featured = matches
      .filter((m) => m.state === "live" || m.state === "completed")
      .slice(0, 2)
      .map((m) => {
        const s0 = m.teams[0].score?.raw ? ` ${m.teams[0].score.raw}` : "";
        const s1 = m.teams[1].score?.raw ? ` vs ${m.teams[1].shortName} ${m.teams[1].score.raw}` : ` vs ${m.teams[1].shortName}`;
        return `${m.teams[0].shortName}${s0}${s1}`;
      })
      .join(" | ");

    if (featured) {
      return `${featured} — Live Cricket Score, ball-by-ball commentary, full scorecard, schedule & Nohar village cricket updates on Nohar Vikash Manch.`;
    }
    return "Get today's Live Cricket Score, ball-by-ball commentary, full scorecard, upcoming international & T20 league schedule, and Nohar village cricket updates.";
  }, [matches]);

  const seoSchema = useMemo(() => {
    const topEvents = matches.slice(0, 10).map((m, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "SportsEvent",
        name: `${m.title}${m.matchNumber ? `, ${m.matchNumber}` : ""}`,
        sport: "Cricket",
        url: `https://noharvikashmanch.in/cricket/${encodeURIComponent(m.id)}`,
        startDate: m.dateISO || undefined,
        location: m.venue
          ? {
              "@type": "Place",
              name: m.venue,
              ...(m.city ? { address: { "@type": "PostalAddress", addressLocality: m.city } } : {}),
            }
          : undefined,
        competitor: m.teams.map((t) => ({
          "@type": "SportsTeam",
          name: t.name,
        })),
      },
    }));

    return {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Live Cricket Score, Full Scorecard & Schedule — Nohar Vikash Manch",
      description: seoDescription,
      url: "https://noharvikashmanch.in/cricket",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: topEvents,
      },
    };
  }, [matches, seoDescription]);

  const handleApplyParsedHtml = (parsedMatches: CricketMatch[]) => {
    saveHtmlParsedMatches(parsedMatches);
    setHasParsedHtml(true);
    toast.success(`Extracted ${parsedMatches.length} matches into scoreboard!`);
    void loadData(false);
  };

  const handleClearParsedHtml = () => {
    clearHtmlParsedMatches();
    setHasParsedHtml(false);
    toast.info("Cleared imported HTML matches.");
    void loadData(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-secondary/15 to-background">
      <SEO
        title="Live Cricket Score, Full Scorecard, Commentary & Schedule (लाइव क्रिकेट स्कोर)"
        description={seoDescription}
        keywords="live cricket score, today match live score, cricket scorecard, ball by ball commentary, cricket schedule, test odi t20i live score, ipl live score, आज का क्रिकेट लाइव स्कोर, क्रिकेट मैच स्कोरकार्ड, nohar cricket, nohar vikash manch"
        canonical="https://noharvikashmanch.in/cricket"
        schema={seoSchema}
      />

      <PageBanner
        pageKey="cricket"
        icon={Trophy}
        title="Live Cricket Scoreboard"
        subtitle="Real-time international fixtures, league results, schedules, stories & Nohar village cricket"
      />

      {/* Quick-Match Live Ticker Bar */}
      {matches.length > 0 && (
        <div className="bg-card/90 border-b border-border/80 backdrop-blur-md">
          <div className="container mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] no-scrollbar">
            <span className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-[11px] font-extrabold tracking-wider shrink-0">
              MATCHES
            </span>
            {matches.slice(0, 10).map((m) => {
              const s0 = m.teams[0].score;
              const scoreTxt = s0?.runs !== null && s0?.runs !== undefined ? `${s0.runs}${s0.wickets != null ? `/${s0.wickets}` : ""}` : "";
              return (
                <Link
                  key={`ticker-${m.id}`}
                  to={`/cricket/${encodeURIComponent(m.id)}`}
                  className="px-3 py-1 rounded-full bg-secondary/70 hover:bg-primary hover:text-primary-foreground border border-border/70 text-xs font-semibold whitespace-nowrap transition-colors shrink-0 flex items-center gap-1.5"
                >
                  {m.state === "live" && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />}
                  <span>
                    {m.teams[0].shortName} vs {m.teams[1].shortName}
                    {scoreTxt ? ` (${scoreTxt})` : ""}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Top Live Status & Auto-Refresh Control Bar */}
        <div className="rounded-2xl bg-card border border-border shadow-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                Live Public Feeds Active
              </span>
              {feed?.fetchedAt && (
                <span className="text-xs text-muted-foreground">
                  Last synced: {new Date(feed.fetchedAt).toLocaleTimeString("en-IN")}
                  {feed.cached ? " (cached)" : ""}
                </span>
              )}
            </div>

            {feed?.sources && feed.sources.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {feed.sources.map((src) => (
                  <span
                    key={src.name}
                    title={src.error || `${src.count} items loaded`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      src.ok
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                        : "bg-destructive/10 text-destructive border-destructive/25"
                    }`}
                  >
                    {src.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                    {src.name}: {src.ok ? src.count : "Error"}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-secondary/60 rounded-xl px-3 py-1.5 text-xs">
              <span className="text-muted-foreground font-medium">Auto-Refresh:</span>
              {[
                { label: "15s", value: 15 },
                { label: "30s", value: 30 },
                { label: "60s", value: 60 },
                { label: "Off", value: 0 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAutoRefreshSec(opt.value)}
                  className={`px-2 py-0.5 rounded-lg font-bold transition-colors ${
                    autoRefreshSec === opt.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setParserOpen(true)}
              className="gap-1.5 rounded-xl"
            >
              <Code2 className="w-4 h-4 text-accent" />
              <span>HTML Extractor</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="gap-1.5 rounded-xl"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </Button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Live / In Progress", value: counts.live, icon: Radio, color: "text-red-500", filter: "live" as StateFilter },
            { label: "Upcoming Fixtures", value: counts.upcoming, icon: CalendarClock, color: "text-amber-600", filter: "upcoming" as StateFilter },
            { label: "Completed Results", value: counts.completed, icon: Trophy, color: "text-primary", filter: "completed" as StateFilter },
            { label: "Village Cricket", value: counts.village, icon: Activity, color: "text-accent", filter: "village" as StateFilter },
          ].map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={() => setStateFilter(stat.filter)}
              className={`text-left p-4 rounded-2xl bg-card border transition-all shadow-sm hover:shadow-md ${
                stateFilter === stat.filter ? "border-primary ring-2 ring-primary/20" : "border-border"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">{stat.label}</span>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-foreground mt-1">{stat.value}</p>
            </button>
          ))}
        </div>

        {/* Filter & Search Controls */}
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: `All (${counts.all})` },
                  { id: "live", label: `Live (${counts.live})` },
                  { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
                  { id: "completed", label: `Completed (${counts.completed})` },
                  { id: "village", label: `Village (${counts.village})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStateFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    stateFilter === tab.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-card border border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "TEST", "ODI", "T20I", "T20", "LOCAL"] as FormatFilter[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    formatFilter === fmt
                      ? "bg-accent text-accent-foreground"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {fmt === "LOCAL" ? "VILLAGE" : fmt}
                </button>
              ))}

              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search team, series, venue..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-card border border-border text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          {/* Series Category Directory Bar */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-muted-foreground mr-1">Series Type:</span>
            {(
              [
                { id: "all", label: "All Categories" },
                { id: "international", label: "International" },
                { id: "league", label: "T20 Leagues" },
                { id: "domestic", label: "Domestic" },
                { id: "women", label: "Women" },
                { id: "village", label: "Village Cricket" },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1 rounded-full font-semibold transition-colors ${
                  categoryFilter === cat.id
                    ? "bg-foreground text-background"
                    : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 flex items-center justify-between gap-4 text-sm text-destructive">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadData(true)}>
              Retry
            </Button>
          </div>
        )}

        {/* Matches Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-56 rounded-2xl bg-card border border-border animate-pulse p-5 space-y-4">
                <div className="h-4 bg-secondary rounded w-2/3" />
                <div className="h-8 bg-secondary rounded w-full" />
                <div className="h-8 bg-secondary rounded w-full" />
                <div className="h-6 bg-secondary rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-3">
            <Trophy className="w-10 h-10 text-muted-foreground/50 mx-auto" />
            <h3 className="font-display font-bold text-lg text-foreground">No matching cricket fixtures</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Try resetting your filters, refreshing live feeds, or using the HTML Extractor to parse a snapshot.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setStateFilter("all");
                  setFormatFilter("ALL");
                  setCategoryFilter("all");
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </Button>
              <Button type="button" size="sm" onClick={() => setParserOpen(true)}>
                Open HTML Extractor
              </Button>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredMatches.map((match) => (
              <CricketMatchCard key={match.id} match={match} justUpdated={updatedMatchIds.has(match.id)} />
            ))}
          </motion.div>
        )}

        {/* 3-Column Cricket Portal Hub: Latest News & Schedule | Top Stories | Village Videos & Gallery */}
        <div className="grid lg:grid-cols-12 gap-6 pt-4 items-start">
          {/* LEFT COLUMN (3 cols): Latest News + Schedule */}
          <div className="lg:col-span-3 min-w-0 w-full space-y-6">
            <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
              <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-primary border-b border-border pb-2.5 flex items-center gap-2">
                <Newspaper className="w-4 h-4" />
                <span>Latest News</span>
              </h2>
              {!feed?.news || feed.news.length === 0 ? (
                <p className="text-xs text-muted-foreground">Headlines unavailable right now.</p>
              ) : (
                <div className="divide-y divide-border/60">
                  {feed.news.slice(0, 8).map((article) => (
                    <a
                      key={`left-${article.id}`}
                      href={article.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block py-2.5 group"
                    >
                      <h3 className="text-xs font-semibold text-foreground group-hover:text-primary group-hover:underline leading-snug line-clamp-2">
                        {article.title}
                      </h3>
                      {article.pubDate && (
                        <p className="text-[10px] text-muted-foreground mt-1">{article.pubDate}</p>
                      )}
                    </a>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
              <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-primary border-b border-border pb-2.5 flex items-center gap-2">
                <CalendarClock className="w-4 h-4" />
                <span>Schedule</span>
              </h2>
              {upcomingSchedule.length === 0 ? (
                <p className="text-xs text-muted-foreground">No upcoming matches right now.</p>
              ) : (
                <div className="divide-y divide-border/60">
                  {upcomingSchedule.map((item) => (
                    <Link
                      key={`sched-${item.id}`}
                      to={`/cricket/${encodeURIComponent(item.id)}`}
                      className="block py-2.5 hover:text-primary transition-colors"
                    >
                      <p className="text-xs font-bold text-foreground line-clamp-1">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {item.matchNumber ? `${item.matchNumber} • ` : ""}
                        {formatMatchDateTimeIST(item.dateISO, item.timeUTC)}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* CENTER COLUMN (6 cols): Top Cricket Stories with Thumbnails */}
          <div className="lg:col-span-6 min-w-0 w-full space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-lg text-foreground">Top Cricket Stories</h2>
              <span className="text-xs text-muted-foreground">Live BBC Sport RSS</span>
            </div>

            {topStories.length === 0 ? (
              <div className="rounded-2xl bg-card border border-border p-8 text-center text-sm text-muted-foreground">
                Cricket stories unavailable right now.
              </div>
            ) : (
              <div className="space-y-4">
                {topStories.map((story) => (
                  <a
                    key={`story-${story.id}`}
                    href={story.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-2xl bg-card border border-border shadow-card hover:shadow-lg hover:border-primary/40 transition-all overflow-hidden group"
                  >
                    <div className="flex flex-col sm:flex-row">
                      {story.thumbnailUrl && (
                        <div className="sm:w-48 aspect-video sm:aspect-auto shrink-0 overflow-hidden bg-secondary">
                          <img
                            src={story.thumbnailUrl}
                            alt={story.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      )}
                      <div className="p-4 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display font-bold text-sm sm:text-base text-foreground group-hover:text-primary transition-colors line-clamp-2">
                            {story.title}
                          </h3>
                          <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                        </div>
                        {story.description && (
                          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                            {story.description}
                          </p>
                        )}
                        {story.pubDate && (
                          <p className="text-[11px] text-muted-foreground/80 pt-1">{story.pubDate}</p>
                        )}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (3 cols): Village Videos & Gallery Highlights */}
          <div className="lg:col-span-3 min-w-0 w-full space-y-6">
            <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                  <Video className="w-4 h-4" />
                  <span>Village Videos</span>
                </h2>
                <Link to="/videos" className="text-xs font-bold text-accent hover:underline">
                  All →
                </Link>
              </div>
              {villageMedia.videos.length === 0 ? (
                <p className="text-xs text-muted-foreground">No village videos posted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {villageMedia.videos.map((v) => (
                    <Link
                      key={v.id}
                      to="/videos"
                      className="block p-2.5 rounded-xl bg-secondary/40 hover:bg-secondary/80 transition-colors"
                    >
                      <p className="text-xs font-bold text-foreground line-clamp-2">{v.title || "Community Video"}</p>
                      {v.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{v.description}</p>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                  <Camera className="w-4 h-4" />
                  <span>Latest Photos</span>
                </h2>
                <Link to="/gallery" className="text-xs font-bold text-accent hover:underline">
                  All →
                </Link>
              </div>
              {villageMedia.photos.length === 0 ? (
                <p className="text-xs text-muted-foreground">No gallery photos available yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {villageMedia.photos.map((p) => (
                    <Link
                      key={p.id}
                      to="/gallery"
                      className="group relative aspect-square rounded-xl overflow-hidden border border-border bg-secondary"
                    >
                      <img
                        src={p.image}
                        alt={p.title || "Village photo"}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      <HtmlCarouselParserModal
        open={parserOpen}
        onOpenChange={setParserOpen}
        onApplyMatches={handleApplyParsedHtml}
        onClearParsed={handleClearParsedHtml}
        hasParsedMatches={hasParsedHtml}
      />
    </div>
  );
}
