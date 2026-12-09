export type VoiceLangMode = "hi-IN" | "en-IN";

export type VoiceIntentType = "navigate" | "search" | "action";

export type VoiceResultKind =
  | "page"
  | "blog"
  | "event"
  | "member"
  | "service"
  | "sport"
  | "gallery"
  | "video"
  | "heritage"
  | "lekha_record"
  | "lekha_event"
  | "donation"
  | "complaint";

export interface VoicePageTarget {
  id: string;
  path: string;
  titleHi: string;
  titleEn: string;
  descriptionHi: string;
  descriptionEn: string;
  badge: string;
  keywords: string[];
  /** Higher priority when query directly names this category */
  priorityBoost?: number;
}

export interface VoiceSearchResult {
  id: string;
  kind: VoiceResultKind;
  title: string;
  subtitle?: string;
  snippet?: string;
  url: string;
  image?: string | null;
  badge: string;
  score: number;
  meta?: Record<string, string>;
}

export interface VoiceAction {
  type: "scroll_top" | "scroll_bottom" | "go_back";
  labelHi: string;
  labelEn: string;
}

export interface VoiceQueryResponse {
  rawQuery: string;
  cleanedQuery: string;
  intent: VoiceIntentType;
  detectedCategory?: VoiceResultKind | null;
  action?: VoiceAction;
  autoNavigateTo?: VoiceSearchResult | null;
  results: VoiceSearchResult[];
  replyHi: string;
  replyEn: string;
}
