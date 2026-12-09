export type CricketMatchState = "live" | "upcoming" | "completed";
export type CricketMatchFormat = "TEST" | "ODI" | "T20I" | "T20" | "LOCAL" | "CRICKET";
export type CricketMatchCategory = "international" | "league" | "domestic" | "women" | "village";
export type CricketSourceKind = "espn-live" | "thesportsdb" | "html-parser" | "village-db";

export interface CricketInningsScore {
  runs: number | null;
  wickets: number | null;
  overs: string | null;
  raw: string;
  isBatting?: boolean;
}

export interface CricketTeamInfo {
  id?: string | null;
  name: string;
  shortName: string;
  flagUrl: string | null;
  score: CricketInningsScore | null;
}

export interface CricketPerformer {
  label: string;
  detail: string;
}

export interface CricketBatsmanRow {
  name: string;
  runs: string;
  balls: string;
  fours: string;
  sixes: string;
  sr: string;
}

export interface CricketBowlerRow {
  name: string;
  overs: string;
  maidens: string;
  runs: string;
  wickets: string;
  econ: string;
  wides?: string;
  noBalls?: string;
}

export interface CricketScorecardBatterRow extends CricketBatsmanRow {
  dismissal: string;
}

export interface CricketInningsCard {
  title: string;
  batters: CricketScorecardBatterRow[];
  extras?: string | null;
  total?: string | null;
  yetToBat?: string[];
  fallOfWickets?: string | null;
  bowlers: CricketBowlerRow[];
}

export interface CricketCommentaryItem {
  id: string;
  type: "over-summary" | "ball";
  over?: string;
  scoreBadge?: string;
  text: string;
  overHeader?: string;
  battersSummary?: string[];
  bowlersSummary?: string[];
}

export interface CricketKeyStats {
  partnership?: string | null;
  lastWicket?: string | null;
  fow?: string | null;
  reviews?: string | null;
}

export interface CricketMatch {
  id: string;
  source: CricketSourceKind;
  matchNumber?: string;
  seriesName: string;
  title: string;
  format: CricketMatchFormat;
  category?: CricketMatchCategory;
  state: CricketMatchState;
  statusText: string;
  dateISO?: string | null;
  timeUTC?: string | null;
  venue?: string | null;
  city?: string | null;
  country?: string | null;
  thumbUrl?: string | null;
  leagueBadgeUrl?: string | null;
  teams: [CricketTeamInfo, CricketTeamInfo];
  resultSummary?: string | null;
  tossInfo?: string | null;
  topPerformers?: CricketPerformer[];
  battingRows?: CricketBatsmanRow[];
  bowlingRows?: CricketBowlerRow[];
  liveStats?: Array<{ label: string; value: string }>;
  keyStats?: CricketKeyStats;
  recentBalls?: string[];
  commentary?: CricketCommentaryItem[];
  fullScorecard?: CricketInningsCard[];
  scheduleUrl?: string | null;
  forecastUrl?: string | null;
  externalUrl?: string | null;
}

export interface CricketNewsItem {
  id: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  thumbnailUrl?: string | null;
}

export interface CricketSourceHealth {
  name: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface CricketFeedResponse {
  matches: CricketMatch[];
  news: CricketNewsItem[];
  sources: CricketSourceHealth[];
  fetchedAt: string;
  cached: boolean;
}

export interface CricketTeamProfile {
  id: string;
  name: string;
  country?: string | null;
  badgeUrl?: string | null;
  description?: string | null;
}

export interface CricketMatchDetailResponse {
  match: CricketMatch | null;
  homeTeamProfile?: CricketTeamProfile | null;
  awayTeamProfile?: CricketTeamProfile | null;
  otherMatches?: CricketMatch[];
  relatedNews: CricketNewsItem[];
  fetchedAt: string;
  error?: string;
}

export interface HtmlParseReport {
  matches: CricketMatch[];
  totalCarouselItems: number;
  ignoredAdsCount: number;
  warnings: string[];
}
