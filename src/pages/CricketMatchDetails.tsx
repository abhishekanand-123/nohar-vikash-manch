import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  MessageSquareText,
  Newspaper,
  Radio,
  RefreshCw,
  Shield,
  Trophy,
  Users,
} from "lucide-react";
import SEO from "@/components/common/SEO";
import {
  calculateRunRate,
  fetchCricketMatchDetail,
  formatMatchDateTimeIST,
} from "@/lib/cricket/cricketApi";
import { resolveFlagUrl } from "@/lib/cricket/cricbuzzParser";
import { CricketMatchDetailResponse, CricketTeamInfo } from "@/lib/cricket/types";
import { Button } from "@/components/ui/button";

type DetailTab = "live" | "scorecard" | "commentary" | "squads" | "info" | "news";

function TeamLargeBadge({ team }: { team: CricketTeamInfo }) {
  const [imgErr, setImgErr] = useState(false);
  const resolvedFlag = resolveFlagUrl(team.name, team.flagUrl);

  if (resolvedFlag && !imgErr) {
    return (
      <img
        src={resolvedFlag}
        alt={team.name}
        onError={() => setImgErr(true)}
        className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border border-border bg-slate-200 dark:bg-slate-800 shadow-sm shrink-0"
      />
    );
  }

  return (
    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center font-display font-extrabold text-base text-primary shrink-0">
      {team.shortName.slice(0, 3)}
    </div>
  );
}

function BallChip({ token }: { token: string }) {
  const t = token.trim();
  if (t === "|") {
    return <span className="text-muted-foreground font-bold px-0.5">|</span>;
  }
  const upper = t.toUpperCase();
  let cls = "bg-secondary text-foreground border-border";
  if (upper.includes("W")) {
    cls = "bg-red-500 text-white border-red-600";
  } else if (t === "4") {
    cls = "bg-blue-600 text-white border-blue-700";
  } else if (t === "6") {
    cls = "bg-accent text-accent-foreground border-accent";
  } else if (t === "." || t === "0") {
    cls = "bg-secondary/70 text-muted-foreground border-border";
  } else {
    cls = "bg-primary/15 text-primary border-primary/30";
  }
  return (
    <span
      className={`inline-flex items-center justify-center min-w-[26px] h-[26px] px-1.5 rounded-full text-[11px] font-bold border tabular-nums ${cls}`}
    >
      {t}
    </span>
  );
}

export default function CricketMatchDetails() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<CricketMatchDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("live");

  const loadDetail = useCallback(
    async (isRefresh = false, signal?: AbortSignal) => {
      if (!id) return;
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setErrorMsg(null);
        const data = await fetchCricketMatchDetail(decodeURIComponent(id), signal);
        setDetail(data);
        if (data.error && !data.match) {
          setErrorMsg(data.error);
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setErrorMsg(err?.message || "Failed to load match details.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDetail(false, controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  // Auto-refresh live matches every 15s
  useEffect(() => {
    if (detail?.match?.state !== "live") return;
    const timer = window.setInterval(() => {
      void loadDetail(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [detail?.match?.state, loadDetail]);

  const match = detail?.match;
  const otherMatches = detail?.otherMatches ?? [];

  const activeBattingTeam = useMemo(() => {
    if (!match) return null;
    return match.teams.find((t) => t.score?.isBatting) || match.teams.find((t) => t.score?.raw) || match.teams[0];
  }, [match]);

  const activeCrr = useMemo(() => {
    if (!activeBattingTeam?.score) return null;
    return calculateRunRate(activeBattingTeam.score.runs, activeBattingTeam.score.overs);
  }, [activeBattingTeam]);

  const extractedSquadPlayers = useMemo(() => {
    if (!match?.fullScorecard || match.fullScorecard.length === 0) return [];
    return match.fullScorecard.map((inn) => ({
      title: inn.title,
      played: inn.batters.map((b) => b.name),
      yetToBat: inn.yetToBat ?? [],
      bowlers: inn.bowlers.map((bw) => bw.name),
    }));
  }, [match]);

  const tabs: Array<{ id: DetailTab; label: string; icon: typeof Radio }> = [
    { id: "live", label: "Live", icon: Radio },
    { id: "scorecard", label: "Scorecard", icon: FileText },
    { id: "commentary", label: "Commentary", icon: MessageSquareText },
    { id: "squads", label: "Squads", icon: Users },
    { id: "info", label: "Info", icon: Info },
    { id: "news", label: "News", icon: Newspaper },
  ];

  const seoMeta = useMemo(() => {
    if (!match) {
      return {
        title: "Live Cricket Match Score, Full Scorecard & Commentary",
        description:
          "Follow real-time cricket match scores, batting & bowling scorecard, fall of wickets, partnerships, squads, and ball-by-ball commentary on Nohar Vikash Manch.",
        keywords:
          "live cricket score, cricket scorecard, ball by ball commentary, cricket match details, live match today, nohar cricket",
        schema: undefined as Record<string, unknown> | undefined,
      };
    }

    const t0 = match.teams[0];
    const t1 = match.teams[1];
    const score0 = t0.score?.raw ? ` ${t0.score.raw}` : "";
    const score1 = t1.score?.raw ? ` ${t1.score.raw}` : "";
    const matchLabel = `${match.title.trim()}${match.matchNumber ? `, ${match.matchNumber.trim()}` : ""}`;
    const scoreSnippet = `${t0.shortName}${score0} vs ${t1.shortName}${score1}`;
    const venuePart = match.venue ? ` at ${match.venue}${match.city ? `, ${match.city}` : ""}` : "";
    const statusPart = match.statusText ? ` (${match.statusText})` : "";

    const title = `${matchLabel} Live Cricket Score, Scorecard & Commentary`;
    const description = `${matchLabel} (${match.seriesName})${venuePart}: ${scoreSnippet}${statusPart}. Check live score, batters & bowlers stats, full scorecard, playing XI and commentary.`;
    const keywords = [
      `${t0.name} vs ${t1.name} live score`,
      `${t0.shortName} vs ${t1.shortName} scorecard`,
      `${match.seriesName} live score`,
      `${match.format} live cricket score`,
      "live cricket score",
      "full scorecard",
      "ball by ball commentary",
      "playing xi",
      match.venue || "",
      "लाइव क्रिकेट स्कोर",
    ]
      .filter(Boolean)
      .join(", ");

    const schema: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "SportsEvent",
      name: `${matchLabel} — ${match.seriesName}`,
      description,
      sport: "Cricket",
      url: id ? `https://noharvikashmanch.in/cricket/${encodeURIComponent(id)}` : "https://noharvikashmanch.in/cricket",
      startDate: match.dateISO || undefined,
      eventStatus: "https://schema.org/EventScheduled",
      location: match.venue
        ? {
            "@type": "Place",
            name: match.venue,
            address: {
              "@type": "PostalAddress",
              addressLocality: match.city || match.venue,
            },
          }
        : undefined,
      competitor: match.teams.map((t) => ({
        "@type": "SportsTeam",
        name: t.name,
      })),
      organizer: {
        "@type": "Organization",
        name: match.seriesName,
      },
    };

    return { title, description, keywords, schema };
  }, [match, id]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-secondary/15 to-background pb-14">
      <SEO
        title={seoMeta.title}
        description={seoMeta.description}
        keywords={seoMeta.keywords}
        canonical={id ? `https://noharvikashmanch.in/cricket/${encodeURIComponent(id)}` : undefined}
        schema={seoMeta.schema}
      />

      {/* Top Quick-Match Switcher Strip */}
      {otherMatches.length > 0 && (
        <div className="bg-card/90 border-b border-border/80 backdrop-blur-md sticky top-16 z-30">
          <div className="container mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] no-scrollbar">
            <Link
              to="/cricket"
              className="px-3 py-1 rounded-full bg-secondary text-xs font-bold text-foreground hover:bg-primary hover:text-primary-foreground transition-colors shrink-0"
            >
              All Matches
            </Link>
            {otherMatches.map((m) => {
              const isCurrent = m.id === match?.id;
              const scoreSnippet =
                m.teams[0].score?.raw || m.teams[1].score?.raw
                  ? `• ${m.teams[0].score?.runs ?? ""}${m.teams[0].score?.wickets != null ? `/${m.teams[0].score.wickets}` : ""}`
                  : "";
              return (
                <Link
                  key={`strip-${m.id}`}
                  to={`/cricket/${encodeURIComponent(m.id)}`}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 flex items-center gap-1.5 ${
                    isCurrent
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-background text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
                  }`}
                >
                  {m.state === "live" && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />}
                  <span>
                    {m.teams[0].shortName} vs {m.teams[1].shortName} {scoreSnippet}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 sm:px-6 max-w-6xl pt-6 sm:pt-8 space-y-6">
        {/* Back + Refresh Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/cricket"
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Cricket Scores</span>
          </Link>

          <div className="flex items-center gap-2">
            {match?.state === "live" && (
              <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                Auto-refreshing every 15s
              </span>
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
            <div className="h-6 bg-secondary rounded w-2/3" />
            <div className="h-24 bg-secondary rounded w-full" />
            <div className="h-64 bg-secondary rounded w-full" />
          </div>
        ) : errorMsg || !match ? (
          <div className="rounded-2xl bg-card border border-destructive/30 p-8 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
            <h1 className="font-display text-xl font-bold text-foreground">Match Details Unavailable</h1>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {errorMsg || "This match record could not be loaded from the public feed."}
            </p>
            <Link to="/cricket">
              <Button type="button">Return to Cricket Scoreboard</Button>
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Main 8-Column Match Center */}
            <div className="lg:col-span-8 min-w-0 w-full space-y-5">
              {/* Match Title, Meta & Score Header Card */}
              <section className="rounded-2xl bg-card border border-border shadow-card overflow-hidden">
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 max-w-full">
                      <h1 className="font-display font-extrabold text-xl sm:text-2xl text-foreground leading-snug break-words">
                        {match.title.trim()}
                        {match.matchNumber ? `, ${match.matchNumber.trim()}` : ""} — {match.seriesName}
                      </h1>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          <strong className="text-foreground">Series:</strong> {match.seriesName}
                        </span>
                        {match.venue && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-accent" />
                            <strong className="text-foreground">Venue:</strong> {match.venue}
                            {match.city ? `, ${match.city}` : ""}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-primary" />
                          <strong className="text-foreground">Date:</strong>{" "}
                          {formatMatchDateTimeIST(match.dateISO, match.timeUTC)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-lg bg-secondary text-xs font-extrabold text-foreground">
                        {match.format}
                      </span>
                      {match.state === "live" ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-500/15 text-red-600 border border-red-500/30">
                          <Radio className="w-3.5 h-3.5 animate-pulse" />
                          LIVE
                        </span>
                      ) : match.state === "completed" ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 border border-emerald-500/30">
                          <Trophy className="w-3.5 h-3.5" />
                          RESULT
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 border border-amber-500/30">
                          UPCOMING
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Teams Score Row */}
                  <div className="grid sm:grid-cols-2 gap-3 pt-1 min-w-0">
                    {match.teams.map((team, idx) => {
                      const crr = calculateRunRate(team.score?.runs, team.score?.overs);
                      return (
                        <div
                          key={`team-hdr-${idx}`}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 min-w-0 ${
                            team.score?.isBatting
                              ? "bg-primary/5 border-primary/35"
                              : "bg-secondary/35 border-border/70"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <TeamLargeBadge team={team} />
                            <div className="min-w-0">
                              <p className="font-display font-bold text-sm sm:text-base text-foreground truncate">
                                {team.name}
                              </p>
                              <p className="text-xs font-semibold text-muted-foreground">{team.shortName}</p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="font-display font-extrabold text-lg sm:text-xl text-foreground tabular-nums">
                              {team.score && team.score.runs !== null
                                ? team.score.raw.includes("&")
                                  ? team.score.raw.replace(/\([^)]*\)/g, "").trim()
                                  : `${team.score.runs}${team.score.wickets !== null ? `/${team.score.wickets}` : ""}${team.score.isBatting ? " *" : ""}`
                                : team.score?.raw || "Yet to bat"}
                            </p>
                            {(team.score?.overs || crr) && (
                              <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
                                {team.score?.overs ? `(${team.score.overs} ov)` : ""}
                                {team.score?.overs && crr ? " • " : ""}
                                {crr ? `CRR ${crr}` : ""}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tab Bar */}
                <div className="px-4 sm:px-6 border-t border-border bg-secondary/25 flex items-center gap-1 w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] no-scrollbar">
                  {tabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-3 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors flex items-center gap-1.5 ${
                          active
                            ? "border-primary text-primary"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <tab.icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* TAB 1: LIVE */}
              {activeTab === "live" && (
                <div className="space-y-5">
                  {/* Current Score + Status Summary Card */}
                  <section className="rounded-2xl bg-card border border-border shadow-card p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-3 min-w-0">
                        <span className="font-display text-2xl font-extrabold text-foreground tabular-nums">
                          {activeBattingTeam?.shortName}{" "}
                          {activeBattingTeam?.score?.runs !== null && activeBattingTeam?.score?.runs !== undefined
                            ? `${activeBattingTeam.score.runs}${
                                activeBattingTeam.score.wickets !== null ? `/${activeBattingTeam.score.wickets}` : ""
                              }${activeBattingTeam.score.overs ? ` (${activeBattingTeam.score.overs})` : ""}`
                            : "Yet to bat"}
                        </span>
                        {activeCrr && (
                          <span className="text-xs font-bold text-muted-foreground">CRR: {activeCrr}</span>
                        )}
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-destructive break-words">{match.statusText}</span>
                    </div>

                    {/* Batters & Bowlers + Key Stats Grid */}
                    <div className="grid md:grid-cols-12 gap-4 min-w-0">
                      {/* Left: Live Batters & Bowlers Tables */}
                      <div className="md:col-span-7 min-w-0 w-full space-y-4">
                        {match.battingRows && match.battingRows.length > 0 ? (
                          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] rounded-xl border border-border">
                            <table className="min-w-[440px] w-full text-xs sm:text-sm text-left">
                              <thead className="bg-secondary/60 text-[11px] uppercase text-muted-foreground">
                                <tr>
                                  <th className="py-2 px-3">Batter</th>
                                  <th className="py-2 px-2 text-right">R</th>
                                  <th className="py-2 px-2 text-right">B</th>
                                  <th className="py-2 px-2 text-right">4s</th>
                                  <th className="py-2 px-2 text-right">6s</th>
                                  <th className="py-2 px-3 text-right">SR</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/60">
                                {match.battingRows.map((b, idx) => (
                                  <tr key={idx}>
                                    <td className="py-2.5 px-3 font-bold text-primary">{b.name}</td>
                                    <td className="py-2.5 px-2 text-right font-extrabold tabular-nums">{b.runs}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{b.balls}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums">{b.fours}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums">{b.sixes}</td>
                                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{b.sr}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl bg-secondary/35 text-xs text-muted-foreground">
                            Live batter statistics will appear once play is underway or check the{" "}
                            <button
                              type="button"
                              onClick={() => setActiveTab("scorecard")}
                              className="text-primary font-bold hover:underline"
                            >
                              Scorecard
                            </button>{" "}
                            tab.
                          </div>
                        )}

                        {match.bowlingRows && match.bowlingRows.length > 0 && (
                          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] rounded-xl border border-border">
                            <table className="min-w-[420px] w-full text-xs sm:text-sm text-left">
                              <thead className="bg-secondary/60 text-[11px] uppercase text-muted-foreground">
                                <tr>
                                  <th className="py-2 px-3">Bowler</th>
                                  <th className="py-2 px-2 text-right">O</th>
                                  <th className="py-2 px-2 text-right">M</th>
                                  <th className="py-2 px-2 text-right">R</th>
                                  <th className="py-2 px-2 text-right">W</th>
                                  <th className="py-2 px-3 text-right">ECO</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/60">
                                {match.bowlingRows.map((bw, idx) => (
                                  <tr key={idx}>
                                    <td className="py-2.5 px-3 font-bold text-primary">{bw.name}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums">{bw.overs}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{bw.maidens}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums">{bw.runs}</td>
                                    <td className="py-2.5 px-2 text-right font-extrabold text-accent tabular-nums">
                                      {bw.wickets}
                                    </td>
                                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{bw.econ}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Right: Key Stats Card */}
                      <div className="md:col-span-5 min-w-0 w-full rounded-xl border border-border bg-secondary/25 p-4 space-y-2.5 text-xs break-words">
                        <h3 className="font-display font-bold text-sm text-foreground border-b border-border pb-2">
                          Key Stats
                        </h3>
                        {match.keyStats?.partnership && (
                          <p>
                            <strong className="text-foreground">Partnership:</strong>{" "}
                            <span className="text-muted-foreground">{match.keyStats.partnership}</span>
                          </p>
                        )}
                        {match.keyStats?.lastWicket && (
                          <p>
                            <strong className="text-foreground">Last Wkt:</strong>{" "}
                            <span className="text-muted-foreground">{match.keyStats.lastWicket}</span>
                          </p>
                        )}
                        {match.keyStats?.fow && (
                          <p>
                            <strong className="text-foreground">FoW:</strong>{" "}
                            <span className="text-muted-foreground">{match.keyStats.fow}</span>
                          </p>
                        )}
                        {match.liveStats?.map((st, idx) => (
                          <p key={idx}>
                            <strong className="text-foreground">{st.label}:</strong>{" "}
                            <span className="text-muted-foreground">{st.value}</span>
                          </p>
                        ))}
                        {match.tossInfo && (
                          <p>
                            <strong className="text-foreground">🪙 Toss:</strong>{" "}
                            <span className="text-muted-foreground">{match.tossInfo}</span>
                          </p>
                        )}
                        {match.keyStats?.reviews && (
                          <p>
                            <strong className="text-foreground">Reviews Left:</strong>{" "}
                            <span className="text-muted-foreground">{match.keyStats.reviews}</span>
                          </p>
                        )}
                        {!match.keyStats?.partnership &&
                          !match.tossInfo &&
                          (!match.liveStats || match.liveStats.length === 0) && (
                            <p className="text-muted-foreground">{match.resultSummary || match.statusText}</p>
                          )}
                      </div>
                    </div>

                    {/* Recent Balls */}
                    {match.recentBalls && match.recentBalls.length > 0 && (
                      <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-muted-foreground mr-1">Recent:</span>
                        {match.recentBalls.map((ball, i) => (
                          <BallChip key={i} token={ball} />
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Live Ball-by-Ball Commentary Preview */}
                  {match.commentary && match.commentary.length > 0 && (
                    <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                      <div className="flex items-center justify-between border-b border-border pb-2.5">
                        <h2 className="font-display font-bold text-base text-foreground">Ball-by-Ball Commentary</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab("commentary")}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          Full Commentary →
                        </button>
                      </div>
                      <div className="space-y-3">
                        {match.commentary.slice(0, 8).map((c) =>
                          c.type === "over-summary" ? (
                            <div
                              key={c.id}
                              className="p-3.5 rounded-xl bg-secondary/60 border border-border space-y-1.5 text-xs"
                            >
                              <p className="font-display font-extrabold text-foreground">{c.overHeader}</p>
                              <div className="grid sm:grid-cols-2 gap-1 text-muted-foreground">
                                {c.battersSummary?.map((b, i) => (
                                  <span key={`cb-${i}`}>{b}</span>
                                ))}
                                {c.bowlersSummary?.map((bw, i) => (
                                  <span key={`cbw-${i}`}>{bw}</span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div key={c.id} className="flex items-start gap-3 text-xs sm:text-sm py-1.5 border-b border-border/40 last:border-0">
                              <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                                {c.over && <span className="font-extrabold text-foreground tabular-nums">{c.over}</span>}
                                {c.scoreBadge && <BallChip token={c.scoreBadge} />}
                              </div>
                              <p className="text-foreground/90 leading-relaxed">{c.text}</p>
                            </div>
                          )
                        )}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* TAB 2: FULL SCORECARD */}
              {activeTab === "scorecard" && (
                <div className="space-y-5">
                  {match.fullScorecard && match.fullScorecard.length > 0 ? (
                    match.fullScorecard.map((inn, idx) => (
                      <section key={idx} className="rounded-2xl bg-card border border-border shadow-card overflow-hidden">
                        <div className="px-5 py-3.5 bg-primary/10 border-b border-border flex flex-wrap items-center justify-between gap-2">
                          <h2 className="font-display font-bold text-base text-foreground">{inn.title}</h2>
                          {inn.total && <span className="text-xs sm:text-sm font-extrabold text-primary">{inn.total}</span>}
                        </div>

                        <div className="p-4 sm:p-5 space-y-4">
                          {/* Batting Table */}
                          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] rounded-xl border border-border">
                            <table className="min-w-[540px] w-full text-xs sm:text-sm text-left">
                              <thead className="bg-secondary/60 text-[11px] uppercase text-muted-foreground">
                                <tr>
                                  <th className="py-2 px-3">Batter</th>
                                  <th className="py-2 px-3">Dismissal</th>
                                  <th className="py-2 px-2 text-right">R</th>
                                  <th className="py-2 px-2 text-right">B</th>
                                  <th className="py-2 px-2 text-right">4s</th>
                                  <th className="py-2 px-2 text-right">6s</th>
                                  <th className="py-2 px-3 text-right">SR</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/60">
                                {inn.batters.map((b, bi) => (
                                  <tr key={bi}>
                                    <td className="py-2.5 px-3 font-bold text-primary whitespace-nowrap">{b.name}</td>
                                    <td className="py-2.5 px-3 text-muted-foreground">{b.dismissal}</td>
                                    <td className="py-2.5 px-2 text-right font-extrabold tabular-nums">{b.runs}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{b.balls}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums">{b.fours}</td>
                                    <td className="py-2.5 px-2 text-right tabular-nums">{b.sixes}</td>
                                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{b.sr}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {(inn.extras || inn.total) && (
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-secondary/40 text-xs">
                              {inn.extras && (
                                <span>
                                  <strong>Extras:</strong> {inn.extras}
                                </span>
                              )}
                              {inn.total && (
                                <span className="font-bold text-foreground">
                                  <strong>Total:</strong> {inn.total}
                                </span>
                              )}
                            </div>
                          )}

                          {inn.yetToBat && inn.yetToBat.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              <strong className="text-foreground">Yet to bat:</strong> {inn.yetToBat.join(", ")}
                            </p>
                          )}

                          {inn.fallOfWickets && (
                            <p className="text-xs text-muted-foreground">
                              <strong className="text-foreground">Fall of wickets:</strong> {inn.fallOfWickets}
                            </p>
                          )}

                          {/* Bowling Table */}
                          {inn.bowlers.length > 0 && (
                            <div className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch] rounded-xl border border-border">
                              <table className="min-w-[460px] w-full text-xs sm:text-sm text-left">
                                <thead className="bg-secondary/60 text-[11px] uppercase text-muted-foreground">
                                  <tr>
                                    <th className="py-2 px-3">Bowler</th>
                                    <th className="py-2 px-2 text-right">O</th>
                                    <th className="py-2 px-2 text-right">M</th>
                                    <th className="py-2 px-2 text-right">R</th>
                                    <th className="py-2 px-2 text-right">W</th>
                                    <th className="py-2 px-2 text-right">Econ</th>
                                    <th className="py-2 px-2 text-right">WD</th>
                                    <th className="py-2 px-3 text-right">NB</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                  {inn.bowlers.map((bw, bwi) => (
                                    <tr key={bwi}>
                                      <td className="py-2.5 px-3 font-bold text-primary whitespace-nowrap">{bw.name}</td>
                                      <td className="py-2.5 px-2 text-right tabular-nums">{bw.overs}</td>
                                      <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{bw.maidens}</td>
                                      <td className="py-2.5 px-2 text-right tabular-nums">{bw.runs}</td>
                                      <td className="py-2.5 px-2 text-right font-extrabold text-accent tabular-nums">
                                        {bw.wickets}
                                      </td>
                                      <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{bw.econ}</td>
                                      <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">
                                        {bw.wides ?? "0"}
                                      </td>
                                      <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                                        {bw.noBalls ?? "0"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </section>
                    ))
                  ) : (
                    <section className="rounded-2xl bg-card border border-border shadow-card p-6 space-y-4">
                      <h2 className="font-display font-bold text-lg text-foreground">Innings Summary</h2>
                      <div className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x [webkit-overflow-scrolling:touch]">
                        <table className="min-w-[360px] w-full text-sm text-left">
                          <thead>
                            <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                              <th className="py-2 pr-3">Team</th>
                              <th className="py-2 px-3">Runs</th>
                              <th className="py-2 px-3">Wickets</th>
                              <th className="py-2 px-3">Overs</th>
                              <th className="py-2 pl-3 text-right">Run Rate</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {match.teams.map((t, idx) => {
                              const crr = calculateRunRate(t.score?.runs, t.score?.overs);
                              return (
                                <tr key={`sum-${idx}`}>
                                  <td className="py-3 pr-3 font-bold">{t.name}</td>
                                  <td className="py-3 px-3 tabular-nums">{t.score?.runs ?? "—"}</td>
                                  <td className="py-3 px-3 tabular-nums">{t.score?.wickets ?? "—"}</td>
                                  <td className="py-3 px-3 tabular-nums">{t.score?.overs ?? "—"}</td>
                                  <td className="py-3 pl-3 text-right tabular-nums text-primary font-semibold">
                                    {crr ?? "—"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {match.topPerformers && match.topPerformers.length > 0 && (
                        <div className="space-y-2 pt-2">
                          {match.topPerformers.map((p, i) => (
                            <div key={i} className="p-2.5 rounded-xl bg-secondary/40 text-xs">
                              <strong className="text-primary mr-1.5">{p.label}:</strong>
                              <span>{p.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}

              {/* TAB 3: FULL COMMENTARY */}
              {activeTab === "commentary" && (
                <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                  <h2 className="font-display font-bold text-lg text-foreground border-b border-border pb-2.5">
                    Ball-by-Ball Commentary
                  </h2>
                  {match.commentary && match.commentary.length > 0 ? (
                    <div className="space-y-3">
                      {match.commentary.map((c) =>
                        c.type === "over-summary" ? (
                          <div key={c.id} className="p-3.5 rounded-xl bg-secondary/60 border border-border space-y-1.5 text-xs">
                            <p className="font-display font-extrabold text-foreground">{c.overHeader}</p>
                            <div className="grid sm:grid-cols-2 gap-1 text-muted-foreground">
                              {c.battersSummary?.map((b, i) => (
                                <span key={`fb-${i}`}>{b}</span>
                              ))}
                              {c.bowlersSummary?.map((bw, i) => (
                                <span key={`fbw-${i}`}>{bw}</span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div key={c.id} className="flex items-start gap-3 text-xs sm:text-sm py-1.5 border-b border-border/40 last:border-0">
                            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                              {c.over && <span className="font-extrabold text-foreground tabular-nums">{c.over}</span>}
                              {c.scoreBadge && <BallChip token={c.scoreBadge} />}
                            </div>
                            <p className="text-foreground/90 leading-relaxed">{c.text}</p>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground py-4">
                      Ball-by-ball commentary is not available for this fixture yet.
                    </p>
                  )}
                </section>
              )}

              {/* TAB 4: SQUADS */}
              {activeTab === "squads" && (
                <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-4">
                  <h2 className="font-display font-bold text-lg text-foreground border-b border-border pb-2.5">
                    Playing XI &amp; Squads
                  </h2>
                  {extractedSquadPlayers.length > 0 ? (
                    <div className="space-y-4">
                      {extractedSquadPlayers.map((sq, i) => (
                        <div key={i} className="p-4 rounded-xl bg-secondary/35 border border-border/70 space-y-2">
                          <h3 className="font-display font-bold text-sm text-primary">{sq.title}</h3>
                          <p className="text-xs text-foreground">
                            <strong>Batted:</strong> {sq.played.join(", ") || "—"}
                          </p>
                          {sq.yetToBat.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              <strong className="text-foreground">Yet to bat:</strong> {sq.yetToBat.join(", ")}
                            </p>
                          )}
                          {sq.bowlers.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              <strong className="text-foreground">Opposition Bowlers Used:</strong> {sq.bowlers.join(", ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground py-4">
                      Playing XI list will populate once the match innings scorecard starts.
                    </p>
                  )}
                </section>
              )}

              {/* TAB 5: INFO */}
              {activeTab === "info" && (
                <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3 text-sm">
                  <h2 className="font-display font-bold text-lg text-foreground border-b border-border pb-2.5">
                    Match Info
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    <div className="p-3 rounded-xl bg-secondary/35">
                      <strong className="block text-muted-foreground text-xs">Match</strong>
                      <span>{match.title}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/35">
                      <strong className="block text-muted-foreground text-xs">Series</strong>
                      <span>{match.seriesName}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/35">
                      <strong className="block text-muted-foreground text-xs">Format</strong>
                      <span>{match.format}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/35">
                      <strong className="block text-muted-foreground text-xs">Date &amp; Time</strong>
                      <span>{formatMatchDateTimeIST(match.dateISO, match.timeUTC)}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/35">
                      <strong className="block text-muted-foreground text-xs">Venue</strong>
                      <span>{match.venue ? `${match.venue}${match.city ? `, ${match.city}` : ""}` : "TBA"}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/35">
                      <strong className="block text-muted-foreground text-xs">Toss</strong>
                      <span>{match.tossInfo || "Not reported yet"}</span>
                    </div>
                  </div>
                  {match.externalUrl && match.externalUrl.startsWith("http") && (
                    <a
                      href={match.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline pt-2"
                    >
                      <span>View Original Public Match Page</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </section>
              )}

              {/* TAB 6: NEWS */}
              {activeTab === "news" && (
                <section className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                  <h2 className="font-display font-bold text-lg text-foreground border-b border-border pb-2.5">
                    Cricket News &amp; Updates
                  </h2>
                  {detail?.relatedNews && detail.relatedNews.length > 0 ? (
                    <div className="space-y-3">
                      {detail.relatedNews.map((n) => (
                        <a
                          key={n.id}
                          href={n.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-3.5 rounded-xl bg-secondary/35 hover:bg-secondary/70 border border-border/60 transition-colors"
                        >
                          <h3 className="text-sm font-bold text-foreground hover:text-primary">{n.title}</h3>
                          {n.description && <p className="text-xs text-muted-foreground mt-1">{n.description}</p>}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No cricket headlines available right now.</p>
                  )}
                </section>
              )}
            </div>

            {/* Right Sidebar (4 columns) */}
            <aside className="lg:col-span-4 min-w-0 w-full space-y-5">
              {(detail?.homeTeamProfile || detail?.awayTeamProfile) && (
                <div className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-4">
                  <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2 border-b border-border pb-2.5">
                    <Shield className="w-4 h-4 text-primary" />
                    <span>Team Profiles</span>
                  </h2>
                  {[detail.homeTeamProfile, detail.awayTeamProfile].filter(Boolean).map((profile) => (
                    <div key={profile!.id} className="space-y-1">
                      <h3 className="text-sm font-bold text-foreground">
                        {profile!.name}
                        {profile!.country ? ` (${profile!.country})` : ""}
                      </h3>
                      {profile!.description && (
                        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                          {profile!.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-2xl bg-card border border-border shadow-card p-5 space-y-3">
                <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2 border-b border-border pb-2.5">
                  <Newspaper className="w-4 h-4 text-accent" />
                  <span>Latest Cricket Headlines</span>
                </h2>
                {detail?.relatedNews && detail.relatedNews.length > 0 ? (
                  <div className="space-y-2.5">
                    {detail.relatedNews.slice(0, 6).map((news) => (
                      <a
                        key={`side-${news.id}`}
                        href={news.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 rounded-xl bg-secondary/35 hover:bg-secondary/70 border border-border/60 transition-colors"
                      >
                        <p className="text-xs font-bold text-foreground line-clamp-2">{news.title}</p>
                        {news.pubDate && <p className="text-[10px] text-muted-foreground mt-1">{news.pubDate}</p>}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Cricket headlines unavailable right now.</p>
                )}
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/25 p-5 space-y-2">
                <h3 className="font-display font-bold text-sm text-foreground">नोहर खेल क्लब (LNCC)</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  गाँव नौहर के स्थानीय क्रिकेट टूर्नामेंट, फुटबॉल और खेल आयोजनों के लिए स्पोर्ट्स क्लब पेज देखें।
                </p>
                <Link
                  to="/sports"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline pt-1"
                >
                  <span>Explore Village Sports →</span>
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
