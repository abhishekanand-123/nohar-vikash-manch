export type JobCategory =
  | "result"
  | "admitcard"
  | "latestjob"
  | "answerkey"
  | "syllabus"
  | "admission"
  | "certificate"
  | "outsourcing"
  | "important";

export type JobRegion =
  | "all"
  | "bihar"
  | "up"
  | "delhi"
  | "rajasthan"
  | "central"
  | "other";

export interface JobCategoryMeta {
  id: JobCategory;
  label: string;
  labelHi: string;
  description: string;
  viewMoreUrl?: string;
}

export interface JobItem {
  id: string;
  title: string;
  url: string;
  category: JobCategory;
  region: JobRegion;
  pubDate?: string;
  isNew?: boolean;
  isExternalRedirect?: boolean;
  source: "sarkari-live" | "sarkari-rss" | "html-extractor" | "snapshot";
  summary?: string;
}

export interface JobQuickHighlight {
  id: string;
  title: string;
  url: string;
  category: JobCategory;
  tag?: string;
}

export interface JobMarqueeAlert {
  id: string;
  title: string;
  url: string;
  category: JobCategory;
}

export interface JobKeyValueRow {
  label: string;
  value: string;
}

export interface JobVacancyRow {
  postName: string;
  totalPost: string;
  eligibility: string;
}

export interface JobExtraTable {
  heading: string;
  headers: string[];
  rows: string[][];
}

export interface JobImportantLink {
  label: string;
  url: string;
  linkText: string;
}

export interface JobFaqItem {
  question: string;
  answer: string;
}

export interface JobDetail {
  id: string;
  title: string;
  postDate?: string;
  shortInfo?: string;
  category: JobCategory;
  sourceUrl: string;
  totalPosts?: string;
  organization?: string;
  importantDates: string[];
  applicationFee: string[];
  ageLimit: {
    heading?: string;
    points: string[];
  };
  vacancyHeading?: string;
  vacancies: JobVacancyRow[];
  extraTables: JobExtraTable[];
  importantLinks: JobImportantLink[];
  extraSections: Array<{
    heading: string;
    items: string[];
  }>;
  source: "live-scrape" | "rss-summary" | "snapshot-fallback";
}

export interface JobsSourceStatus {
  name: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface PrivateJobItem {
  id: string;
  title: string;
  company: string;
  location: string;
  jobType?: string;
  salary?: string;
  pubDate?: string;
  url: string;
  source: "remotive-live" | "bihar-feed";
  isNew?: boolean;
}

export interface JobsFeedResponse {
  fetchedAt: string;
  cached?: boolean;
  highlights: JobQuickHighlight[];
  marqueeAlerts: JobMarqueeAlert[];
  items: JobItem[];
  privateJobs?: PrivateJobItem[];
  sources: JobsSourceStatus[];
}

export interface JobsDetailResponse {
  fetchedAt: string;
  cached?: boolean;
  detail: JobDetail | null;
  relatedItems: JobItem[];
  error?: string;
}
