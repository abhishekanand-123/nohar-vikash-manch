import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Info,
  Link2,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import SEO from "@/components/common/SEO";
import { fetchJobDetail } from "@/lib/jobs/jobsApi";
import { JOB_CATEGORIES } from "@/lib/jobs/jobsParser";
import { JobsDetailResponse } from "@/lib/jobs/types";
import { Button } from "@/components/ui/button";

export default function SarkariJobDetails() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const targetUrlParam = searchParams.get("url") || "";

  const [data, setData] = useState<JobsDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (isRefresh = false, signal?: AbortSignal) => {
      if (!id) return;
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setErrorMsg(null);
        const res = await fetchJobDetail(decodeURIComponent(id), {
          targetUrl: targetUrlParam,
          signal,
        });
        setData(res);
        if (!res.detail && res.error) {
          setErrorMsg(res.error);
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setErrorMsg(err?.message || "Failed to load recruitment details.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, targetUrlParam]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDetail(false, controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  const detail = data?.detail;
  const relatedItems = data?.relatedItems ?? [];
  const catMeta = useMemo(
    () => JOB_CATEGORIES.find((c) => c.id === detail?.category) || JOB_CATEGORIES[0],
    [detail?.category]
  );

  const safeImportantLinks = useMemo(() => {
    if (!detail?.importantLinks) return [];
    return detail.importantLinks.filter((lnk) => {
      const u = (lnk.url || "").toLowerCase();
      return (
        u.startsWith("http") &&
        !u.includes("sarkariresult.com") &&
        !u.includes("sarkariresultportal.com")
      );
    });
  }, [detail?.importantLinks]);

  const primaryOfficialLink = safeImportantLinks[0] || null;

  const seoMeta = useMemo(() => {
    if (!detail) {
      return {
        title: "Sarkari Job, Admit Card & Result Details",
        description:
          "View application dates, exam fee, age limit, vacancy breakdown, eligibility criteria, and official direct apply links on Nohar Vikash Manch.",
        keywords: "sarkari result, sarkari job details, admit card, syllabus, online form",
        schema: undefined as Record<string, unknown> | undefined,
      };
    }

    const datesSnippet = detail.importantDates.slice(0, 2).join(" | ");
    const feeSnippet = detail.applicationFee.slice(0, 1).join("");
    const description = [
      detail.title,
      detail.totalPosts ? `Vacancies: ${detail.totalPosts}` : "",
      datesSnippet,
      feeSnippet,
      detail.shortInfo?.slice(0, 140) || "",
    ]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 300);

    const schema: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: detail.title,
      description,
      url: id ? `https://noharvikashmanch.in/jobs/${encodeURIComponent(id)}` : "https://noharvikashmanch.in/jobs",
      publisher: {
        "@type": "Organization",
        name: "Nohar Vikash Manch",
        url: "https://noharvikashmanch.in",
      },
    };

    return {
      title: `${detail.title} — Apply Online, Dates, Fee, Eligibility & Official Link`,
      description,
      keywords: `${detail.title}, ${catMeta.label}, sarkari result, latest govt jobs 2026, official notification pdf, application fee, age limit, vacancy details, admit card, answer key, syllabus, online form`,
      schema,
    };
  }, [detail, id, catMeta.label]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-secondary/15 to-background pb-14">
      <SEO
        title={seoMeta.title}
        description={seoMeta.description}
        keywords={seoMeta.keywords}
        canonical={id ? `https://noharvikashmanch.in/jobs/${encodeURIComponent(id)}` : undefined}
        schema={seoMeta.schema}
      />

      <div className="container mx-auto px-4 sm:px-6 max-w-6xl pt-6 sm:pt-8 space-y-6">
        {/* Top Navigation & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sarkari Jobs &amp; Results</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {primaryOfficialLink && (
              <a
                href={primaryOfficialLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity"
              >
                <span>{primaryOfficialLink.label}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDetail(true)}
              disabled={refreshing}
              className="gap-1.5 rounded-xl"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-card border border-border p-8 space-y-4 animate-pulse">
            <div className="h-7 bg-secondary rounded w-3/4" />
            <div className="h-24 bg-secondary rounded w-full" />
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="h-44 bg-secondary rounded" />
              <div className="h-44 bg-secondary rounded" />
            </div>
          </div>
        ) : errorMsg || !detail ? (
          <div className="rounded-2xl bg-card border border-destructive/30 p-8 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
            <h1 className="font-display text-xl font-bold text-foreground">Recruitment Details Unavailable</h1>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {errorMsg || "This recruitment record could not be loaded right now."}
            </p>
            <Link to="/jobs">
              <Button type="button">Return to Sarkari Jobs Portal</Button>
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Main 8-Column Detail Summary */}
            <div className="lg:col-span-8 min-w-0 w-full space-y-5">
              {/* Post Header & Short Info Card */}
              <section className="rounded-2xl bg-card border border-border shadow-card overflow-hidden">
                <div className="px-4 sm:px-6 py-2.5 bg-primary/10 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-primary">
                    Nohar Vikash Manch • Official Recruitment &amp; Exam Sheet
                  </span>
                  {detail.postDate && (
                    <span className="font-semibold text-muted-foreground">
                      Post Date / Update: <strong className="text-foreground">{detail.postDate}</strong>
                    </span>
                  )}
                </div>
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-primary/12 text-primary text-xs font-extrabold">
                      {catMeta.label}
                    </span>
                    {detail.totalPosts && (
                      <span className="px-2.5 py-1 rounded-full bg-accent/15 text-accent text-xs font-extrabold">
                        Total Vacancy: {detail.totalPosts}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                      Name Of Post
                    </p>
                    <h1 className="font-display font-extrabold text-xl sm:text-2xl text-foreground leading-snug break-words">
                      {detail.title}
                    </h1>
                  </div>

                  {detail.shortInfo && (
                    <div className="rounded-xl bg-secondary/40 border border-border/70 p-4 space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5" />
                        <span>Short Information</span>
                      </p>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed break-words">
                        {detail.shortInfo}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Important Dates & Application Fee 2-Column Grid */}
              {(detail.importantDates.length > 0 || detail.applicationFee.length > 0) && (
                <div className="grid md:grid-cols-2 gap-5 min-w-0">
                  {/* Important Dates */}
                  <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3 min-w-0">
                    <h2 className="font-display font-bold text-base text-foreground border-b border-border pb-2.5 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-primary shrink-0" />
                      <span>Important Dates</span>
                    </h2>
                    {detail.importantDates.length > 0 ? (
                      <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                        {detail.importantDates.map((d, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="break-words">{d}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">See official notification for schedule dates.</p>
                    )}
                  </section>

                  {/* Application Fee */}
                  <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3 min-w-0">
                    <h2 className="font-display font-bold text-base text-foreground border-b border-border pb-2.5 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-accent shrink-0" />
                      <span>Application Fee</span>
                    </h2>
                    {detail.applicationFee.length > 0 ? (
                      <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                        {detail.applicationFee.map((f, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 mt-2" />
                            <span className="break-words">{f}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">Refer to official notice for fee rules.</p>
                    )}
                  </section>
                </div>
              )}

              {/* Age Limit */}
              {detail.ageLimit.points.length > 0 && (
                <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                  <h2 className="font-display font-bold text-base text-foreground border-b border-border pb-2.5 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                    <span>{detail.ageLimit.heading || "Age Limit & Relaxation"}</span>
                  </h2>
                  <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                    {detail.ageLimit.points.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span className="break-words">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Vacancy Details Table */}
              {detail.vacancies.length > 0 && (
                <section className="rounded-2xl bg-card border border-border shadow-card p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <h2 className="font-display font-bold text-base sm:text-lg text-foreground flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary shrink-0" />
                      <span>{detail.vacancyHeading || "Vacancy Details & Eligibility"}</span>
                    </h2>
                  </div>

                  <div className="w-full max-w-full overflow-x-auto touch-auto [-webkit-overflow-scrolling:touch] rounded-xl border border-border">
                    <table className="min-w-[500px] w-full text-xs sm:text-sm text-left">
                      <thead className="bg-secondary/65 text-[11px] uppercase text-muted-foreground">
                        <tr>
                          <th className="py-2.5 px-3">Post Name</th>
                          <th className="py-2.5 px-3 text-center">Total Post</th>
                          <th className="py-2.5 px-3">Eligibility Criteria</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {detail.vacancies.map((v, idx) => (
                          <tr key={idx}>
                            <td className="py-3 px-3 font-bold text-primary align-top">{v.postName}</td>
                            <td className="py-3 px-3 text-center font-extrabold tabular-nums align-top">
                              {v.totalPost || "—"}
                            </td>
                            <td className="py-3 px-3 text-foreground/90 leading-relaxed align-top">
                              {v.eligibility || "As per official notification"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Extra Tables (Physical Eligibility, Category Distribution, etc.) */}
              {detail.extraTables.map((tbl, tIdx) => (
                <section key={tIdx} className="rounded-2xl bg-card border border-border shadow-card p-4 sm:p-5 space-y-3">
                  <h2 className="font-display font-bold text-base text-foreground border-b border-border pb-2.5">
                    {tbl.heading}
                  </h2>
                  <div className="w-full max-w-full overflow-x-auto touch-auto [-webkit-overflow-scrolling:touch] rounded-xl border border-border">
                    <table className="min-w-[480px] w-full text-xs sm:text-sm text-left">
                      <thead className="bg-secondary/65 text-[11px] uppercase text-muted-foreground">
                        <tr>
                          {tbl.headers.map((h, hi) => (
                            <th key={hi} className="py-2 px-3">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {tbl.rows.map((r, ri) => (
                          <tr key={ri}>
                            {r.map((cell, ci) => (
                              <td key={ci} className="py-2.5 px-3">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}

              {/* Important Direct Links */}
              {safeImportantLinks.length > 0 && (
                <section className="rounded-2xl bg-card border border-primary/25 shadow-card p-5 space-y-4">
                  <h2 className="font-display font-bold text-base sm:text-lg text-foreground border-b border-border pb-2.5 flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-primary shrink-0" />
                    <span>Useful Official &amp; Important Links</span>
                  </h2>

                  <div className="divide-y divide-border/60">
                    {safeImportantLinks.map((lnk, idx) => (
                      <div
                        key={idx}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <span className="text-xs sm:text-sm font-bold text-foreground">{lnk.label}</span>
                        <a
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity shrink-0"
                        >
                          <span>{lnk.linkText}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Extra Instructional Sections */}
              {detail.extraSections.map((sec, idx) => (
                <section key={idx} className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                  <h2 className="font-display font-bold text-base text-foreground border-b border-border pb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <span>{sec.heading}</span>
                  </h2>
                  <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                    {sec.items.map((pt, pi) => (
                      <li key={pi} className="flex items-start gap-2">
                        <span className="font-bold text-primary">{pi + 1}.</span>
                        <span className="break-words">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            {/* Right Sidebar (4 Columns) */}
            <aside className="lg:col-span-4 min-w-0 w-full space-y-5">
              <div className="rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/25 p-5 space-y-3">
                <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-primary" />
                  <span>Direct Verification</span>
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  आवेदन करने से पहले आधिकारिक अधिसूचना (Official Notification PDF) अवश्य पढ़ें और अंतिम तिथि से पहले फॉर्म भरें।
                </p>
                {primaryOfficialLink ? (
                  <a
                    href={primaryOfficialLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>{primaryOfficialLink.label} — {primaryOfficialLink.linkText}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <Link
                    to="/jobs"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Browse All {catMeta.label} Updates</span>
                  </Link>
                )}
              </div>

              {/* Related Updates */}
              <div className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                <h2 className="font-display font-bold text-base text-foreground border-b border-border pb-2.5">
                  Related {catMeta.label} Updates
                </h2>
                {relatedItems.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Browse the main portal for more updates.</p>
                ) : (
                  <div className="divide-y divide-border/60">
                    {relatedItems.map((rel) => (
                      <Link
                        key={`rel-${rel.category}-${rel.id}`}
                        to={`/jobs/${encodeURIComponent(rel.id)}?url=${encodeURIComponent(rel.url)}`}
                        className="block py-2.5 group"
                      >
                        <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                          {rel.title}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
