import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Code2,
  ExternalLink,
  FileBadge2,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Layers,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import PageBanner from "@/components/layout/PageBanner";
import SEO from "@/components/common/SEO";
import JobsHtmlExtractorModal from "@/components/jobs/JobsHtmlExtractorModal";
import {
  clearHtmlParsedJobs,
  fetchJobsDashboard,
  loadHtmlParsedJobs,
  saveHtmlParsedJobs,
} from "@/lib/jobs/jobsApi";
import { JOB_CATEGORIES, SARKARI_FAQS } from "@/lib/jobs/jobsParser";
import { JobCategory, JobItem, JobMarqueeAlert, JobQuickHighlight, JobRegion, JobsFeedResponse } from "@/lib/jobs/types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type CategoryFilter = "all" | JobCategory;
type PortalTab = "sarkari" | "private";

const CATEGORY_STYLE: Record<
  JobCategory,
  {
    icon: typeof Briefcase;
    accentBg: string;
    accentText: string;
    borderTop: string;
    badgeBg: string;
  }
> = {
  latestjob: {
    icon: Briefcase,
    accentBg: "bg-emerald-500/12",
    accentText: "text-emerald-700 dark:text-emerald-300",
    borderTop: "border-t-emerald-500",
    badgeBg: "bg-emerald-500 text-white",
  },
  admitcard: {
    icon: FileBadge2,
    accentBg: "bg-orange-500/12",
    accentText: "text-orange-700 dark:text-orange-300",
    borderTop: "border-t-orange-500",
    badgeBg: "bg-orange-500 text-white",
  },
  result: {
    icon: Award,
    accentBg: "bg-blue-500/12",
    accentText: "text-blue-700 dark:text-blue-300",
    borderTop: "border-t-blue-600",
    badgeBg: "bg-blue-600 text-white",
  },
  answerkey: {
    icon: KeyRound,
    accentBg: "bg-purple-500/12",
    accentText: "text-purple-700 dark:text-purple-300",
    borderTop: "border-t-purple-500",
    badgeBg: "bg-purple-600 text-white",
  },
  syllabus: {
    icon: BookOpen,
    accentBg: "bg-teal-500/12",
    accentText: "text-teal-700 dark:text-teal-300",
    borderTop: "border-t-teal-500",
    badgeBg: "bg-teal-600 text-white",
  },
  admission: {
    icon: GraduationCap,
    accentBg: "bg-amber-500/12",
    accentText: "text-amber-700 dark:text-amber-300",
    borderTop: "border-t-amber-500",
    badgeBg: "bg-amber-600 text-white",
  },
  certificate: {
    icon: FileCheck2,
    accentBg: "bg-cyan-500/12",
    accentText: "text-cyan-700 dark:text-cyan-300",
    borderTop: "border-t-cyan-500",
    badgeBg: "bg-cyan-600 text-white",
  },
  outsourcing: {
    icon: ClipboardCheck,
    accentBg: "bg-rose-500/12",
    accentText: "text-rose-700 dark:text-rose-300",
    borderTop: "border-t-rose-500",
    badgeBg: "bg-rose-600 text-white",
  },
  important: {
    icon: Layers,
    accentBg: "bg-indigo-500/12",
    accentText: "text-indigo-700 dark:text-indigo-300",
    borderTop: "border-t-indigo-500",
    badgeBg: "bg-indigo-600 text-white",
  },
};

const HIGHLIGHT_GRADIENTS = [
  "from-emerald-600 to-teal-700",
  "from-blue-600 to-indigo-700",
  "from-orange-500 to-amber-600",
  "from-rose-600 to-red-700",
  "from-teal-600 to-cyan-700",
  "from-green-600 to-emerald-700",
  "from-fuchsia-600 to-purple-700",
  "from-sky-600 to-blue-700",
];

const REGION_OPTIONS: Array<{ id: JobRegion; label: string }> = [
  { id: "all", label: "All India" },
  { id: "bihar", label: "Bihar (BPSC/BSEB)" },
  { id: "up", label: "UP (UPPSC/UPSSSC)" },
  { id: "central", label: "Central (UPSC/SSC/RRB)" },
  { id: "delhi", label: "Delhi (DSSSB)" },
  { id: "rajasthan", label: "Rajasthan (RPSC/RSSB)" },
];

const BIHAR_PRIVATE_CITIES = [
  "Bihar",
  "Patna",
  "Madhepura",
  "Saharsa",
  "Purnia",
  "Bhagalpur",
  "Muzaffarpur",
  "Darbhanga",
  "Gaya",
  "Begusarai",
  "Remote",
];

const BIHAR_PRIVATE_ROLE_SHORTCUTS = [
  { label: "Banking & Finance", query: "banking finance" },
  { label: "Computer Operator & Office", query: "computer operator office" },
  { label: "Sales & Delivery Executive", query: "sales delivery" },
  { label: "Hospital, Nursing & Pharma", query: "hospital nurse pharma" },
  { label: "Private School / Coaching Teacher", query: "teacher faculty" },
  { label: "ITI / Electrician / Technician", query: "technician electrician" },
];

const INDEED_BIHAR_URL = "https://in.indeed.com/l-bihar-jobs.html?vjk=5b96c08b47bf6143";
const NAUKRI_BIHAR_URL = "https://www.naukri.com/jobs-in-bihar";

function buildIndeedBiharSearchUrl(role: string, city: string): string {
  const cleanRole = role.trim();
  const cleanCity = city.trim();
  if (!cleanRole && (!cleanCity || cleanCity === "Bihar")) {
    return INDEED_BIHAR_URL;
  }
  const location = cleanCity === "Remote" ? "Remote, India" : cleanCity === "Bihar" ? "Bihar" : `${cleanCity}, Bihar`;
  const params = new URLSearchParams();
  if (cleanRole) params.set("q", cleanRole);
  params.set("l", location);
  params.set("sort", "date");
  params.set("fromage", "7");
  return `https://in.indeed.com/jobs?${params.toString()}`;
}

function buildNaukriBiharSearchUrl(role: string, city: string): string {
  const cleanRole = role.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const cleanCity = city.trim().toLowerCase();
  if (!cleanRole && (!cleanCity || cleanCity === "bihar")) {
    return `${NAUKRI_BIHAR_URL}?jobAge=7`;
  }
  if (cleanCity === "remote") {
    return cleanRole
      ? `https://www.naukri.com/work-from-home-${cleanRole}-jobs?jobAge=7`
      : "https://www.naukri.com/remote-jobs-in-bihar?jobAge=7";
  }
  const locSlug = cleanCity === "bihar" ? "bihar" : cleanCity;
  return cleanRole
    ? `https://www.naukri.com/${cleanRole}-jobs-in-${locSlug}?jobAge=7`
    : `https://www.naukri.com/jobs-in-${locSlug}?jobAge=7`;
}

export default function SarkariJobs() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [portalTab, setPortalTab] = useState<PortalTab>(() => {
    if (
      searchParams.get("tab") === "private" ||
      location.hash === "#private-bihar-jobs"
    ) {
      return "private";
    }
    return "sarkari";
  });

  useEffect(() => {
    if (
      searchParams.get("tab") === "private" ||
      location.hash === "#private-bihar-jobs"
    ) {
      setPortalTab("private");
    }
  }, [searchParams, location.hash]);

  const handleSelectPortalTab = (tab: PortalTab) => {
    setPortalTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === "private") next.set("tab", "private");
    else next.delete("tab");
    setSearchParams(next, { replace: true });
  };

  const [feed, setFeed] = useState<JobsFeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [regionFilter, setRegionFilter] = useState<JobRegion>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(60);
  const [expandedCategories, setExpandedCategories] = useState<Set<JobCategory>>(() => new Set());
  const [extractorOpen, setExtractorOpen] = useState(false);
  const [hasParsedHtml, setHasParsedHtml] = useState(() => Boolean(loadHtmlParsedJobs()));
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [privateCity, setPrivateCity] = useState("Bihar");
  const [privateRole, setPrivateRole] = useState("");

  const loadData = useCallback(async (forceRefresh = false, signal?: AbortSignal) => {
    try {
      if (forceRefresh) setRefreshing(true);
      setErrorMsg(null);
      const data = await fetchJobsDashboard({ forceRefresh, signal });
      setFeed(data);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setErrorMsg(err?.message || "Unable to fetch latest Sarkari updates.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(false, controller.signal);
    return () => controller.abort();
  }, [loadData]);

  useEffect(() => {
    if (!autoRefreshSec) return;
    const timer = window.setInterval(() => {
      void loadData(true);
    }, autoRefreshSec * 1000);
    return () => window.clearInterval(timer);
  }, [autoRefreshSec, loadData]);

  const items = feed?.items ?? [];
  const highlights = feed?.highlights ?? [];
  const marqueeAlerts = feed?.marqueeAlerts ?? [];
  const privateJobs = feed?.privateJobs ?? [];

  const filteredPrivateJobs = useMemo(() => {
    const q = privateRole.trim().toLowerCase();
    const city = privateCity.trim().toLowerCase();
    const matched = privateJobs.filter((pj) => {
      const hay = `${pj.title} ${pj.company} ${pj.location} ${pj.jobType || ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (city && city !== "bihar" && !hay.includes(city) && !hay.includes("remote") && !hay.includes("worldwide")) {
        return false;
      }
      return true;
    });
    return matched;
  }, [privateJobs, privateRole, privateCity]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (regionFilter !== "all" && item.region !== regionFilter) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, categoryFilter, regionFilter, searchQuery]);

  const itemsByCategory = useMemo(() => {
    const map = new Map<JobCategory, JobItem[]>();
    for (const cat of JOB_CATEGORIES) {
      map.set(cat.id, []);
    }
    for (const item of filteredItems) {
      const bucket = map.get(item.category);
      if (bucket) bucket.push(item);
    }
    return map;
  }, [filteredItems]);

  const visibleCategories = useMemo(() => {
    if (categoryFilter !== "all") {
      return JOB_CATEGORIES.filter((c) => c.id === categoryFilter);
    }
    if (searchQuery.trim() || regionFilter !== "all") {
      return JOB_CATEGORIES.filter((c) => (itemsByCategory.get(c.id)?.length ?? 0) > 0);
    }
    return JOB_CATEGORIES;
  }, [categoryFilter, searchQuery, regionFilter, itemsByCategory]);

  const toggleCategoryExpand = (cat: JobCategory) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handleApplyParsed = (payload: {
    highlights: JobQuickHighlight[];
    marqueeAlerts: JobMarqueeAlert[];
    items: JobItem[];
  }) => {
    saveHtmlParsedJobs(payload);
    setHasParsedHtml(true);
    toast.success(`Imported ${payload.items.length} Sarkari updates into the portal!`);
    void loadData(false);
  };

  const handleClearParsed = () => {
    clearHtmlParsedJobs();
    setHasParsedHtml(false);
    toast.info("Cleared custom imported HTML snapshot.");
    void loadData(false);
  };

  const seoDescription = useMemo(() => {
    const sample = highlights
      .slice(0, 3)
      .map((h) => h.title)
      .join(" • ");
    if (sample) {
      return `${sample} — Sarkari Result, Admit Card, Latest Govt Jobs, Answer Key, Syllabus & Bihar/UP Online Forms on Nohar Vikash Manch.`;
    }
    return "Check Latest Sarkari Jobs, Government Exam Results, Admit Cards, Answer Keys, Syllabus, Admissions & Certificates across India, Bihar & UP on Nohar Vikash Manch.";
  }, [highlights]);

  const seoSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: "Sarkari Jobs, Results, Admit Card & Exam Updates — Nohar Vikash Manch",
          description: seoDescription,
          url: "https://noharvikashmanch.in/jobs",
        },
        {
          "@type": "FAQPage",
          mainEntity: SARKARI_FAQS.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer,
            },
          })),
        },
      ],
    }),
    [seoDescription]
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-secondary/15 to-background">
      <SEO
        title="Sarkari Result 2026–27, Latest Govt Jobs, Admit Card, Answer Key & Private Jobs in Bihar"
        description={seoDescription}
        keywords="sarkari result, sarkari result 2026, sarkari jobs, latest govt jobs 2026, private jobs in bihar, indeed bihar jobs, naukri jobs in bihar, patna private jobs, madhepura jobs, government jobs india, admit card download, exam result 2026, answer key, exam syllabus, online form 2026, upsc, ssc, railway rrb ntpc, ibps banking, up police si, bihar bpsc, bseb deled, ctet, uptet, admission form, scholarship, certificate download, outsourcing offline jobs, nohar vikash manch"
        canonical="https://noharvikashmanch.in/jobs"
        schema={seoSchema}
      />

      <PageBanner
        pageKey="jobs"
        icon={Briefcase}
        title="Sarkari Jobs & Result Portal"
        subtitle="Latest Govt Vacancies, Admit Cards, Exam Results, Answer Keys, Syllabus & Student Services — Updated Live"
      />

      {/* Live Alerts Quick Strip */}
      {marqueeAlerts.length > 0 && (
        <div className="bg-card/90 border-b border-border/80 backdrop-blur-md">
          <div className="container mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto touch-auto [-webkit-overflow-scrolling:touch] no-scrollbar">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-destructive text-destructive-foreground text-[11px] font-extrabold tracking-wider shrink-0">
              <Radio className="w-3 h-3 animate-pulse" />
              LIVE ALERTS
            </span>
            {marqueeAlerts.map((alert) => (
              <Link
                key={`alert-${alert.id}`}
                to={`/jobs/${encodeURIComponent(alert.id)}?url=${encodeURIComponent(alert.url)}`}
                className="px-3 py-1 rounded-full bg-secondary/75 hover:bg-primary hover:text-primary-foreground border border-border/70 text-xs font-semibold whitespace-nowrap transition-colors shrink-0 flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span>{alert.title}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="container mx-auto px-3 sm:px-6 py-6 sm:py-10 pb-24 sm:pb-12 space-y-6 sm:space-y-8 max-w-7xl min-w-0 w-full">
        {/* Top Live Sync & Controls Card */}
        <div className="rounded-2xl bg-card border border-border shadow-card p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0 w-full">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                Live Govt Updates &amp; RSS Active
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
                    title={src.error || `${src.count} updates loaded`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      src.ok
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                        : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                    }`}
                  >
                    {src.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                    <span>
                      {src.name}: {src.ok ? src.count : "Snapshot active"}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => handleSelectPortalTab("sarkari")}
              aria-pressed={portalTab === "sarkari"}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                portalTab === "sarkari"
                  ? "bg-gradient-to-r from-emerald-600 to-green-700 text-white shadow-md ring-2 ring-emerald-400/60"
                  : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span>Sarkari Jobs &amp; Results</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[9px] uppercase tracking-wider ${
                  portalTab === "sarkari" ? "bg-black/25 text-white" : "bg-primary/15 text-primary"
                }`}
              >
                GOVT
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectPortalTab("private")}
              aria-pressed={portalTab === "private"}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                portalTab === "private"
                  ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md ring-2 ring-amber-300/80"
                  : "bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/40 hover:bg-amber-500/25"
              }`}
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-90 ${
                    portalTab === "private" ? "bg-white" : "bg-amber-500"
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    portalTab === "private" ? "bg-white" : "bg-amber-500"
                  }`}
                />
              </span>
              <span>Private Jobs in Bihar</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[9px] uppercase tracking-wider ${
                  portalTab === "private" ? "bg-black/25 text-white" : "bg-accent text-accent-foreground"
                }`}
              >
                NEW
              </span>
            </button>

            <div className="flex items-center gap-1 bg-secondary/70 rounded-xl p-1 text-xs shrink-0">
              <span className="px-2 text-muted-foreground font-medium">Auto-Refresh:</span>
              {[60, 180, 0].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setAutoRefreshSec(sec)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    autoRefreshSec === sec
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {sec === 0 ? "Off" : sec >= 60 ? `${sec / 60}m` : `${sec}s`}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExtractorOpen(true)}
              className="gap-1.5 rounded-xl"
            >
              <Code2 className="w-4 h-4 text-primary" />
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
              <span>{refreshing ? "Syncing..." : "Refresh"}</span>
            </Button>
          </div>
        </div>

        {/* SARKARI VIEW (DEFAULT) */}
        {portalTab === "sarkari" && highlights.length > 0 && (
          <section className="space-y-3 min-w-0 w-full">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base sm:text-lg text-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
                <span>Trending Forms &amp; Admit Cards (त्वरित लिंक)</span>
              </h2>
              <span className="text-xs text-muted-foreground hidden sm:inline">Click any card for dates, fee &amp; official link</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 min-w-0">
              {highlights.slice(0, 8).map((hl, idx) => {
                const grad = HIGHLIGHT_GRADIENTS[idx % HIGHLIGHT_GRADIENTS.length];
                return (
                  <Link
                    key={hl.id}
                    to={`/jobs/${encodeURIComponent(hl.id)}?url=${encodeURIComponent(hl.url)}`}
                    className={`group relative overflow-hidden min-w-0 w-full rounded-2xl bg-gradient-to-br ${grad} p-3 sm:p-4 text-white shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all flex flex-col justify-between min-h-[84px] sm:min-h-[100px]`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm truncate">
                        {hl.tag || "Live Update"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-80 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                    <p className="font-display font-bold text-xs sm:text-sm leading-snug line-clamp-2 break-words">
                      {hl.title}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* PRIVATE JOBS IN BIHAR VIEW */}
        {portalTab === "private" && (
        <section
          id="private-bihar-jobs"
          className="w-full max-w-full min-w-0 rounded-2xl border-2 border-accent/65 bg-gradient-to-br from-card via-amber-500/[0.04] to-emerald-500/[0.05] shadow-lg p-4 sm:p-6 space-y-5 relative"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 pb-4 min-w-0">
            <div className="space-y-1 min-w-0 max-w-full">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent text-accent-foreground text-[11px] font-extrabold uppercase tracking-wider shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  NEW SECTION • HIGHLIGHTED
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>Patna, Madhepura, Saharsa &amp; All Bihar</span>
                </span>
              </div>
              <h2 className="font-display font-extrabold text-lg sm:text-2xl text-foreground flex items-center gap-2 pt-1 break-words">
                <Building2 className="w-5 h-5 text-accent shrink-0" />
                <span>Private Jobs in Bihar (प्राइवेट नौकरी — Indeed &amp; Naukri)</span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground break-words">
                Search verified Bihar private company openings across Banking, Office, Sales, Delivery, Teaching,
                Healthcare &amp; Remote jobs directly on Indeed India &amp; Naukri.com.
              </p>
            </div>
          </div>

          {/* Direct Portal Cards: Indeed Bihar & Naukri Bihar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
            <a
              href={INDEED_BIHAR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group min-w-0 w-full rounded-2xl bg-card border-2 border-blue-500/35 hover:border-blue-500 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-xs font-extrabold tracking-wide">
                    Indeed India
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase">
                    Live Bihar Listings
                  </span>
                </div>
                <h3 className="font-display font-bold text-base text-foreground group-hover:text-blue-600 transition-colors break-words">
                  Private Jobs in Bihar on Indeed
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-2 break-words">
                  Open fresh daily private vacancies in Patna, Madhepura, Muzaffarpur, Gaya &amp; all Bihar districts.
                </p>
              </div>
              <span className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shrink-0 self-start sm:self-center group-hover:bg-blue-700 transition-colors">
                <span>Open</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </a>

            <a
              href={NAUKRI_BIHAR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group min-w-0 w-full rounded-2xl bg-card border-2 border-sky-500/35 hover:border-sky-500 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-sky-600 text-white text-xs font-extrabold tracking-wide">
                    Naukri.com
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase">
                    Corporate &amp; Local
                  </span>
                </div>
                <h3 className="font-display font-bold text-base text-foreground group-hover:text-sky-600 transition-colors break-words">
                  Jobs in Bihar on Naukri.com
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-2 break-words">
                  Browse Bihar banking, finance, back-office, field executive, IT &amp; company openings directly.
                </p>
              </div>
              <span className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold shrink-0 self-start sm:self-center group-hover:bg-sky-700 transition-colors">
                <span>Open</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>

          {/* Interactive Bihar District & Role Quick Search Builder */}
          <div className="rounded-xl bg-card/90 border border-border p-3.5 sm:p-4 space-y-3 min-w-0 w-full">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end min-w-0">
              <div className="sm:col-span-5 space-y-1 min-w-0">
                <label htmlFor="bihar-role-input" className="text-xs font-bold text-foreground">
                  Job Role / Keyword (Optional)
                </label>
                <input
                  id="bihar-role-input"
                  type="text"
                  value={privateRole}
                  onChange={(e) => setPrivateRole(e.target.value)}
                  placeholder="e.g. Computer Operator, Bank, Sales, Teacher..."
                  className="w-full min-w-0 px-3 py-2 rounded-xl border border-border bg-background text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="sm:col-span-3 space-y-1 min-w-0">
                <label htmlFor="bihar-city-select" className="text-xs font-bold text-foreground">
                  Bihar District / City
                </label>
                <select
                  id="bihar-city-select"
                  value={privateCity}
                  onChange={(e) => setPrivateCity(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 rounded-xl border border-border bg-background text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {BIHAR_PRIVATE_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city === "Bihar" ? "All Bihar" : city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4 flex flex-wrap gap-2 min-w-0">
                <a
                  href={buildIndeedBiharSearchUrl(privateRole, privateCity)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <span>Indeed {privateCity}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <a
                  href={buildNaukriBiharSearchUrl(privateRole, privateCity)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <span>Naukri {privateCity}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </div>

            {/* Popular Bihar Private Role Chips (smooth left-to-right scroll on mobile) */}
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 pt-1 w-full max-w-full overflow-x-auto touch-auto [-webkit-overflow-scrolling:touch] no-scrollbar pb-1">
              <span className="text-[11px] font-bold text-muted-foreground mr-1 shrink-0">Quick Roles:</span>
              {BIHAR_PRIVATE_ROLE_SHORTCUTS.map((sc) => (
                <a
                  key={sc.label}
                  href={buildIndeedBiharSearchUrl(sc.query, privateCity)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-full bg-secondary hover:bg-accent hover:text-accent-foreground text-[11px] font-semibold transition-colors inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                >
                  <span>{sc.label}</span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                </a>
              ))}
            </div>
          </div>

          {/* Live Private & Bihar Openings Feed */}
          {privateJobs.length > 0 && (
            <div className="space-y-2.5 min-w-0 w-full">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm text-foreground flex items-center gap-2 min-w-0">
                  <Radio className="w-3.5 h-3.5 text-destructive animate-pulse shrink-0" />
                  <span className="break-words">Latest Private, Apprentice &amp; Remote Posts (Bihar Eligible)</span>
                </h3>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {filteredPrivateJobs.length} matching • {privateJobs.length} synced
                </span>
              </div>

              {filteredPrivateJobs.length === 0 ? (
                <div className="rounded-xl bg-card border border-dashed border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <span className="text-muted-foreground break-words">
                    No cached feed match for &ldquo;{privateRole || privateCity}&rdquo; — open live sorted results directly on Indeed or Naukri:
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={buildIndeedBiharSearchUrl(privateRole, privateCity)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <span>Indeed Latest</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={buildNaukriBiharSearchUrl(privateRole, privateCity)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <span>Naukri Latest</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
                  {filteredPrivateJobs.slice(0, 6).map((pj) => {
                    const isInternal = pj.url.startsWith("/");
                    const cardContent = (
                      <>
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary text-foreground truncate min-w-0">
                            {pj.company}
                          </span>
                          {pj.isNew && (
                            <span className="px-1.5 py-0.5 rounded bg-destructive text-destructive-foreground text-[9px] font-extrabold uppercase shrink-0 animate-pulse">
                              NEW POST
                            </span>
                          )}
                        </div>
                        <p className="font-display font-bold text-xs sm:text-sm text-foreground group-hover:text-primary transition-colors line-clamp-2 break-words">
                          {pj.title}
                        </p>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1 min-w-0">
                          <span className="truncate min-w-0">{pj.location}</span>
                          <span className="font-semibold text-primary shrink-0">
                            {isInternal ? "View Details →" : "Apply →"}
                          </span>
                        </div>
                      </>
                    );

                    return isInternal ? (
                      <Link
                        key={pj.id}
                        to={pj.url}
                        className={`group min-w-0 w-full overflow-hidden rounded-xl bg-card border p-3.5 flex flex-col justify-between gap-2 transition-all hover:shadow-md ${
                          pj.isNew ? "border-accent/60 ring-1 ring-accent/30" : "border-border"
                        }`}
                      >
                        {cardContent}
                      </Link>
                    ) : (
                      <a
                        key={pj.id}
                        href={pj.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`group min-w-0 w-full overflow-hidden rounded-xl bg-card border p-3.5 flex flex-col justify-between gap-2 transition-all hover:shadow-md ${
                          pj.isNew ? "border-accent/60 ring-1 ring-accent/30" : "border-border"
                        }`}
                      >
                        {cardContent}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
        )}

        {/* Filter & Search Toolbar (Sarkari View) */}
        {portalTab === "sarkari" && (
        <>
        <div id="jobs-filter-bar" className="rounded-2xl bg-card border border-border shadow-card p-4 sm:p-5 space-y-4 min-w-0 w-full">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search exam, vacancy, BPSC, UP Police, SSC, CTET, Admit Card..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Region / State Pills (smooth horizontal swipe on mobile) */}
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 text-xs w-full max-w-full overflow-x-auto touch-auto [-webkit-overflow-scrolling:touch] no-scrollbar pb-1">
              <span className="font-bold text-muted-foreground mr-1 shrink-0">Region:</span>
              {REGION_OPTIONS.map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setRegionFilter(reg.id)}
                  className={`px-3 py-1.5 rounded-full font-semibold transition-colors shrink-0 whitespace-nowrap ${
                    regionFilter === reg.id
                      ? "bg-accent text-accent-foreground shadow-sm"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {reg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter Chips (smooth horizontal swipe on mobile) */}
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 pt-2 border-t border-border/60 w-full max-w-full overflow-x-auto touch-auto [-webkit-overflow-scrolling:touch] no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
                categoryFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-secondary text-foreground hover:bg-secondary/80"
              }`}
            >
              All Categories ({items.length})
            </button>
            {JOB_CATEGORIES.map((cat) => {
              const count = items.filter(
                (i) => i.category === cat.id && (regionFilter === "all" || i.region === regionFilter)
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-secondary/80 text-foreground hover:bg-secondary"
                  }`}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Error notice (non-blocking if snapshot exists) */}
        {errorMsg && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-center justify-between gap-4 text-sm text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMsg} — Showing cached/snapshot updates.</span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadData(true)}>
              Retry
            </Button>
          </div>
        )}

        {/* 9 Category Portal Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-80 rounded-2xl bg-card border border-border p-5 space-y-3 animate-pulse">
                <div className="h-6 bg-secondary rounded w-1/2" />
                <div className="h-4 bg-secondary rounded w-full" />
                <div className="h-4 bg-secondary rounded w-5/6" />
                <div className="h-4 bg-secondary rounded w-4/5" />
                <div className="h-4 bg-secondary rounded w-full" />
              </div>
            ))}
          </div>
        ) : visibleCategories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-3">
            <Briefcase className="w-10 h-10 text-muted-foreground/50 mx-auto" />
            <h3 className="font-display font-bold text-lg text-foreground">No matching jobs or exam updates found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Try clearing your search filter or switching to All India to view all available recruitments and results.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setCategoryFilter("all");
                setRegionFilter("all");
                setSearchQuery("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`grid gap-6 min-w-0 w-full ${
              visibleCategories.length === 1 ? "grid-cols-1" : "md:grid-cols-2 lg:grid-cols-3"
            }`}
          >
            {visibleCategories.map((cat) => {
              const style = CATEGORY_STYLE[cat.id];
              const Icon = style.icon;
              const catItems = itemsByCategory.get(cat.id) ?? [];
              const isExpanded = categoryFilter !== "all" || expandedCategories.has(cat.id);
              const displayed = isExpanded ? catItems : catItems.slice(0, 12);

              return (
                <section
                  key={cat.id}
                  className={`rounded-2xl bg-card border border-border border-t-4 ${style.borderTop} shadow-card flex flex-col overflow-hidden min-w-0`}
                >
                  {/* Card Header */}
                  <div className="p-4 sm:p-5 border-b border-border/80 flex items-start justify-between gap-3 bg-secondary/20">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl ${style.accentBg} ${style.accentText} flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display font-extrabold text-base sm:text-lg text-foreground truncate">
                          {cat.label}
                        </h2>
                        <p className="text-[11px] font-medium text-muted-foreground truncate">{cat.labelHi}</p>
                      </div>
                    </div>

                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${style.badgeBg}`}>
                      {catItems.length}
                    </span>
                  </div>

                  {/* Card Items List */}
                  <div className="flex-1 divide-y divide-border/50 px-4 sm:px-5">
                    {displayed.length === 0 ? (
                      <p className="py-8 text-center text-xs text-muted-foreground">
                        No updates in this filter.
                      </p>
                    ) : (
                      displayed.map((item) => (
                        <Link
                          key={`${cat.id}-${item.id}`}
                          to={`/jobs/${encodeURIComponent(item.id)}?url=${encodeURIComponent(item.url)}`}
                          className="py-3 flex items-start justify-between gap-2 group"
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            <p className="text-xs sm:text-sm font-semibold text-foreground group-hover:text-primary transition-colors leading-snug break-words">
                              {item.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                              {item.isNew && (
                                <span className="px-1.5 py-0.2 rounded bg-destructive/15 text-destructive font-bold uppercase">
                                  New
                                </span>
                              )}
                              {item.region !== "other" && (
                                <span className="px-1.5 py-0.2 rounded bg-secondary font-semibold uppercase">
                                  {item.region}
                                </span>
                              )}
                              {item.pubDate && (
                                <span>{new Date(item.pubDate).toLocaleDateString("en-IN")}</span>
                              )}
                            </div>
                          </div>

                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                        </Link>
                      ))
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="px-4 sm:px-5 py-3 border-t border-border/80 bg-secondary/15 flex items-center justify-between gap-2 text-xs">
                    {catItems.length > 12 && categoryFilter === "all" ? (
                      <button
                        type="button"
                        onClick={() => toggleCategoryExpand(cat.id)}
                        className="font-bold text-primary hover:underline inline-flex items-center gap-1"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Show Less</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>View All ({catItems.length})</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="text-muted-foreground text-[11px]">Updated live</span>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter(cat.id);
                        document.getElementById("jobs-filter-bar")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="font-semibold text-muted-foreground hover:text-primary inline-flex items-center gap-1 ml-auto"
                    >
                      <span>Open All {cat.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </section>
              );
            })}
          </motion.div>
        )}

        {/* Nohar Vikash Manch — Sarkari Jobs & Exam Guide */}
        <section className="rounded-2xl bg-card border border-border shadow-card p-5 sm:p-7 space-y-5">
          <div className="border-b border-border pb-3 space-y-1">
            <h2 className="font-display font-bold text-lg sm:text-xl text-foreground">
              Nohar Vikash Manch — Official Sarkari Jobs, Result &amp; Admit Card Desk
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Free, ad-free recruitment summaries and direct official links for youth &amp; students of Gram Nohar,
              Gwalpara (Madhepura, Bihar) and across India.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-secondary/35 border border-border/70 p-4 space-y-1.5">
              <h3 className="font-display font-bold text-sm text-primary">1. Complete One-Page Summary</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Click any job, admit card, or result to view Important Dates, Application Fee, Age Limit, Vacancy Count,
                and Eligibility inside our own clean page — without ad popups.
              </p>
            </div>
            <div className="rounded-xl bg-secondary/35 border border-border/70 p-4 space-y-1.5">
              <h3 className="font-display font-bold text-sm text-primary">2. Bihar, UP &amp; Central Coverage</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Stay updated on BPSC, Bihar Police, BSEB, UPPSC, UPPRPB, UPSSSC, UPSC, SSC, Railway RRB, Banking
                (IBPS/SBI/RBI), Defence, CTET, and University Admissions.
              </p>
            </div>
            <div className="rounded-xl bg-secondary/35 border border-border/70 p-4 space-y-1.5">
              <h3 className="font-display font-bold text-sm text-primary">3. Verified Govt Direct Links</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Every recruitment detail page links directly to official department registration portals, PDF
                notifications, syllabus downloads, and hall tickets.
              </p>
            </div>
            <div className="rounded-xl bg-secondary/35 border border-border/70 p-4 space-y-1.5">
              <h3 className="font-display font-bold text-sm text-primary">4. Step-by-Step Form Checklists</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Always double-check required documents (Photo, Signature, ID Proof, Qualification Certificates) and fee
                deadlines before final form submission.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ & Guidance Section */}
        </>
        )}

        <section className="rounded-2xl bg-card border border-border shadow-card p-5 sm:p-7 space-y-4 min-w-0 w-full">
          <div className="flex items-center gap-2.5 border-b border-border pb-3">
            <HelpCircle className="w-5 h-5 text-primary shrink-0" />
            <div>
              <h2 className="font-display font-bold text-lg text-foreground">
                Frequently Asked Questions — Sarkari Jobs &amp; Exam Portal
              </h2>
              <p className="text-xs text-muted-foreground">
                Quick guide for students &amp; youth of Gram Nohar and across India
              </p>
            </div>
          </div>

          <div className="divide-y divide-border/70">
            {SARKARI_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left font-display font-bold text-sm text-foreground hover:text-primary transition-colors"
                  >
                    <span>{faq.question}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0 text-primary" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <JobsHtmlExtractorModal
        open={extractorOpen}
        onOpenChange={setExtractorOpen}
        onApplyParsed={handleApplyParsed}
        onClearParsed={handleClearParsed}
        hasParsedHtml={hasParsedHtml}
      />
    </div>
  );
}
