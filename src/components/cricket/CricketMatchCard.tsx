import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calendar, MapPin, Radio, Sparkles, Trophy } from "lucide-react";
import { CricketMatch, CricketTeamInfo } from "@/lib/cricket/types";
import { calculateRunRate, formatMatchDateTimeIST } from "@/lib/cricket/cricketApi";
import { resolveFlagUrl } from "@/lib/cricket/cricbuzzParser";

function TeamAvatar({ team }: { team: CricketTeamInfo }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedFlag = resolveFlagUrl(team.name, team.flagUrl);

  if (resolvedFlag && !imgFailed) {
    return (
      <img
        src={resolvedFlag}
        alt={team.name}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="w-8 h-8 rounded-full object-cover border border-border bg-slate-200 dark:bg-slate-800 shrink-0 shadow-sm"
      />
    );
  }

  return (
    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/25 flex items-center justify-center text-[10px] font-extrabold text-primary shrink-0">
      {team.shortName.slice(0, 3)}
    </div>
  );
}

function formatScoreDisplay(team: CricketTeamInfo): { main: string; sub: string | null; isBatting: boolean } {
  if (!team.score || !team.score.raw) {
    return { main: "Yet to bat", sub: null, isBatting: false };
  }
  const { runs, wickets, overs, raw, isBatting } = team.score;
  if (runs === null) {
    return { main: raw, sub: null, isBatting: Boolean(isBatting) };
  }
  if (raw.includes("&")) {
    const cleanMain = raw.replace(/\([^)]*\)/g, "").trim();
    const crr = calculateRunRate(runs, overs);
    const subParts = [overs ? `${overs} ov` : null, crr ? `CRR ${crr}` : null].filter(Boolean);
    return {
      main: cleanMain,
      sub: subParts.length > 0 ? subParts.join(" • ") : null,
      isBatting: Boolean(isBatting),
    };
  }
  const scoreMain = `${wickets !== null ? `${runs}/${wickets}` : `${runs}`}${isBatting ? " *" : ""}`;
  const crr = calculateRunRate(runs, overs);
  const subParts = [overs ? `${overs} ov` : null, crr ? `CRR ${crr}` : null].filter(Boolean);
  return {
    main: scoreMain,
    sub: subParts.length > 0 ? subParts.join(" • ") : null,
    isBatting: Boolean(isBatting),
  };
}

export default function CricketMatchCard({ match, justUpdated = false }: { match: CricketMatch; justUpdated?: boolean }) {
  const [teamA, teamB] = match.teams;
  const scoreA = formatScoreDisplay(teamA);
  const scoreB = formatScoreDisplay(teamB);

  const stateBadge =
    match.state === "live" ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
        LIVE
      </span>
    ) : match.state === "upcoming" ? (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
        UPCOMING
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
        RESULT
      </span>
    );

  const formatColor =
    match.format === "TEST"
      ? "bg-slate-900 text-white dark:bg-slate-700"
      : match.format === "ODI"
      ? "bg-blue-600 text-white"
      : match.format === "LOCAL"
      ? "bg-primary text-primary-foreground"
      : "bg-accent text-accent-foreground";

  return (
    <Link
      to={`/cricket/${encodeURIComponent(match.id)}`}
      className={`group flex flex-col justify-between rounded-2xl bg-card border shadow-card hover:shadow-xl hover:border-primary/40 transition-all duration-300 overflow-hidden ${
        justUpdated ? "border-primary ring-2 ring-primary/35" : "border-border/80"
      }`}
    >
      {/* Top Meta Strip */}
      <div className="px-4 py-3 bg-secondary/45 border-b border-border/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider shrink-0 ${formatColor}`}>
            {match.format}
          </span>
          <span className="text-xs font-medium text-muted-foreground truncate">
            {match.matchNumber ? `${match.matchNumber} • ` : ""}
            {match.seriesName}
          </span>
        </div>
        <div className="shrink-0">{stateBadge}</div>
      </div>

      {/* Center Teams & Scores */}
      <div className="p-4 space-y-3 flex-1">
        {[
          { team: teamA, display: scoreA },
          { team: teamB, display: scoreB },
        ].map(({ team, display }, idx) => (
          <div key={`${match.id}-t-${idx}`} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamAvatar team={team} />
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                  {team.name}
                </p>
                <p className="text-[11px] font-semibold text-muted-foreground">{team.shortName}</p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <p
                className={`font-display font-extrabold text-base sm:text-lg tabular-nums ${
                  display.main === "Yet to bat"
                    ? "text-xs font-medium text-muted-foreground"
                    : display.isBatting
                    ? "text-primary"
                    : "text-foreground"
                }`}
              >
                {display.main}
              </p>
              {display.sub && <p className="text-[11px] font-medium text-muted-foreground tabular-nums">{display.sub}</p>}
            </div>
          </div>
        ))}

        {/* Live/Result Banner */}
        <div
          className={`mt-2 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            match.state === "live"
              ? "bg-red-500/10 text-red-700 dark:text-red-300"
              : match.state === "completed"
              ? "bg-primary/10 text-primary"
              : "bg-secondary text-muted-foreground"
          }`}
        >
          {match.state === "live" ? (
            <Radio className="w-3.5 h-3.5 shrink-0 animate-pulse" />
          ) : match.state === "completed" ? (
            <Trophy className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Calendar className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="line-clamp-1">{match.statusText}</span>
        </div>

        {match.tossInfo && !match.statusText.includes(match.tossInfo) && (
          <p className="text-[11px] font-medium text-muted-foreground px-1 line-clamp-1">
            🪙 Toss: {match.tossInfo}
          </p>
        )}
      </div>

      {/* Bottom Venue & Details CTA */}
      <div className="px-4 py-2.5 bg-secondary/25 border-t border-border/50 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1 truncate">
          {match.venue ? (
            <>
              <MapPin className="w-3 h-3 shrink-0 text-accent" />
              <span className="truncate">
                {match.venue}
                {match.city ? `, ${match.city}` : ""}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="w-3 h-3 shrink-0 text-primary" />
              <span className="truncate">{formatMatchDateTimeIST(match.dateISO, match.timeUTC)}</span>
            </>
          )}
        </span>

        <span className="inline-flex items-center gap-1 font-bold text-primary shrink-0 group-hover:translate-x-0.5 transition-transform">
          <span>Scorecard</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </Link>
  );
}
