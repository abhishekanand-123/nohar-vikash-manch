// Pure JavaScript/TypeScript bilingual (Hindi, Hinglish, English) text normalizer,
// Devanagari-to-Roman phonetic transliterator, synonym expander, and fuzzy scorer.

import { transliterateDevanagariToRoman } from "@/lib/blogSlug";

export { transliterateDevanagariToRoman };

/**
 * Folds common Hinglish & spelling variations into canonical phonetic forms
 * so speech-to-text differences match reliably.
 */
export function phoneticFold(text: string): string {
  return transliterateDevanagariToRoman(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\bw/g, "v")
    .replace(/ph/g, "f")
    .replace(/chh/g, "ch")
    .replace(/sh/g, "s")
    .replace(/bh/g, "b")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/dh/g, "d")
    .replace(/th/g, "t")
    .replace(/jh/g, "j")
    .replace(/z/g, "j")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/aa/g, "a")
    .replace(/au/g, "o")
    .replace(/(.)\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,!?।|"'`~@#$%^&*()_+=\[\]{};:\\/<>–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NAVIGATION_VERBS = new Set([
  "open",
  "go",
  "goto",
  "navigate",
  "visit",
  "show",
  "view",
  "take",
  "launch",
  "kholo",
  "khol",
  "kholen",
  "kholiye",
  "kholna",
  "dikhao",
  "dikha",
  "dikhaiye",
  "dikhaen",
  "dikhana",
  "le",
  "chalo",
  "jao",
  "jana",
  "jaana",
  "jaiye",
  "batao",
  "bataiye",
  "dekho",
  "dekhna",
  "खोलो",
  "खोलें",
  "खोलिए",
  "खोलना",
  "दिखाओ",
  "दिखाएं",
  "दिखाइए",
  "दिखाना",
  "ले",
  "चलो",
  "जाओ",
  "जाना",
  "जाइए",
  "बताओ",
  "बताइए",
  "देखो",
  "देखना",
]);

const STOP_WORDS = new Set([
  ...NAVIGATION_VERBS,
  "search",
  "find",
  "look",
  "looking",
  "for",
  "the",
  "a",
  "an",
  "to",
  "in",
  "on",
  "of",
  "at",
  "by",
  "with",
  "about",
  "from",
  "me",
  "my",
  "please",
  "pls",
  "page",
  "section",
  "screen",
  "website",
  "site",
  "karo",
  "karna",
  "kijiye",
  "krdo",
  "kardo",
  "hai",
  "hain",
  "ho",
  "ka",
  "ki",
  "ke",
  "ko",
  "mein",
  "me",
  "se",
  "par",
  "pe",
  "pej",
  "वाला",
  "वाले",
  "वाली",
  "पेज",
  "करो",
  "करना",
  "कीजिए",
  "करें",
  "खोजो",
  "खोजें",
  "ढूंढो",
  "ढूंढें",
  "सर्च",
  "है",
  "हैं",
  "का",
  "की",
  "के",
  "को",
  "में",
  "से",
  "पर",
  "मुझे",
  "मुझको",
  "हमें",
  "गाँव",
  "गांव",
  "ग्राम",
  "नोहर",
  "नौहर",
  "village",
  "nohar",
  "nauhar",
  "community",
]);

export interface ParsedVoiceQuery {
  raw: string;
  normalized: string;
  cleaned: string;
  phoneticCleaned: string;
  tokens: string[];
  phoneticTokens: string[];
  hasNavVerb: boolean;
}

export function parseVoiceQuery(raw: string): ParsedVoiceQuery {
  const normalized = normalizeText(raw);
  const rawTokens = normalized ? normalized.split(" ") : [];

  let hasNavVerb = false;
  for (const tok of rawTokens) {
    if (NAVIGATION_VERBS.has(tok) || NAVIGATION_VERBS.has(phoneticFold(tok))) {
      hasNavVerb = true;
      break;
    }
  }

  const meaningfulTokens = rawTokens.filter((tok) => {
    const folded = phoneticFold(tok);
    return !STOP_WORDS.has(tok) && !STOP_WORDS.has(folded);
  });

  // Fallback to all non-nav tokens if filtering removed everything (e.g. "nohar village")
  const finalTokens =
    meaningfulTokens.length > 0
      ? meaningfulTokens
      : rawTokens.filter((tok) => !NAVIGATION_VERBS.has(tok) && !NAVIGATION_VERBS.has(phoneticFold(tok)));

  const cleaned = finalTokens.join(" ").trim() || normalized;
  const phoneticCleaned = phoneticFold(cleaned);
  const phoneticTokens = Array.from(
    new Set(finalTokens.map((t) => phoneticFold(t)).filter((t) => t.length >= 2))
  );

  return {
    raw,
    normalized,
    cleaned,
    phoneticCleaned,
    tokens: finalTokens,
    phoneticTokens,
    hasNavVerb,
  };
}

// Bilingual synonym groups in phonetic/normalized form
const SYNONYM_GROUPS: string[][] = [
  ["news", "samachar", "khabar", "khabre", "post", "posts", "blog", "blogs", "update", "updates", "samachar", "taja", "article"],
  ["festival", "festivals", "tyohar", "tyohaar", "parv", "puja", "utsav", "mahotsav", "mela"],
  ["event", "events", "karyakram", "ayojan", "program", "function", "schedule"],
  ["member", "members", "sadasya", "sadasy", "sadasyo", "team", "committee", "samiti", "sangh", "adhikari", "log", "karyakarta"],
  ["complaint", "complaints", "shikayat", "sikayat", "samasya", "problem", "problems", "issue", "issues", "grievance", "pareshani", "dikkat", "report", "madad", "help", "sujhav", "feedback", "contact", "sampark"],
  ["road", "sadak", "gali", "nali", "drainage", "safai", "kachra", "swachh", "svachh"],
  ["electricity", "bijli", "bijali", "light", "lait", "street", "stret", "pole", "current"],
  ["water", "pani", "peyjala", "nal", "chapakal", "handpump"],
  ["ramnavami", "ramnavmi", "ram", "astajam", "ashtajam", "bhandara", "jhanki", "shobhayatra", "sobayatra", "asthan"],
  ["sport", "sports", "khel", "khelkud", "cricket", "kriket", "football", "futbal", "kabaddi", "kabadi", "tournament", "turnament", "match", "club", "klab"],
  ["gallery", "galeri", "photo", "photos", "foto", "tasveer", "tasvir", "picture", "pictures", "image", "images", "pic", "pics"],
  ["video", "videos", "vidio", "clip", "clips", "watch"],
  ["donation", "donate", "daan", "dan", "sahyog", "chanda", "upi", "qr", "payment", "pay", "paisa", "money", "fund"],
  ["lekha", "jokha", "hisab", "hisaab", "account", "accounts", "budget", "audit", "report", "reports", "pdf", "income", "expense", "aay", "vyay"],
  ["udyog", "gramudyog", "service", "services", "seva", "sewa", "mistri", "mastry", "mason", "teacher", "shikshak", "master", "tuition", "electrician", "plumber", "nal", "labor", "labour", "majdoor", "majdur", "worker", "karigar", "rojgar", "job", "kaam"],
  ["doctor", "doctors", "daktar", "hospital", "aspatal", "clinic", "health", "svasthya", "swasthya", "chikitsa", "dawai", "ilaj", "medical"],
  ["heritage", "dharohar", "virasat", "bargad", "banyan", "mandir", "temple", "itihas", "history"],
  ["about", "parichay", "bare", "mission", "vision", "uddeshya"],
  ["home", "main", "mukhya", "ghar", "shuru", "start", "index"],
  ["map", "naksha", "naksa", "location", "address", "pata"],
  ["durga", "durgapuja", "navratri"],
  ["chhath", "chath", "chhat", "surya"],
  ["holi", "fagua", "rang"],
  ["diwali", "deepawali", "dipavali"],
  ["kali", "kalipuja"],
];

const SYNONYM_LOOKUP = new Map<string, Set<string>>();
for (const group of SYNONYM_GROUPS) {
  const foldedGroup = group.map((w) => phoneticFold(w)).filter(Boolean);
  const set = new Set(foldedGroup);
  for (const term of foldedGroup) {
    const existing = SYNONYM_LOOKUP.get(term);
    if (existing) {
      for (const s of set) existing.add(s);
    } else {
      SYNONYM_LOOKUP.set(term, new Set(set));
    }
  }
}

export function expandSynonyms(phoneticToken: string): string[] {
  const set = SYNONYM_LOOKUP.get(phoneticToken);
  if (!set) return [phoneticToken];
  return Array.from(set);
}

/**
 * Bounded Levenshtein distance for short speech-typo tolerance.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 3) return 4;

  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export interface SearchableDocument {
  primaryText: string;
  secondaryText?: string;
  keywords?: string[];
}

/**
 * Computes a 0..150 relevance score for a candidate document against a parsed query.
 */
export function scoreMatch(parsed: ParsedVoiceQuery, doc: SearchableDocument): number {
  const primaryNorm = normalizeText(doc.primaryText);
  const secondaryNorm = normalizeText(doc.secondaryText ?? "");
  const keywordsNorm = (doc.keywords ?? []).map((k) => normalizeText(k)).join(" ");

  const primaryPhonetic = phoneticFold(doc.primaryText);
  const secondaryPhonetic = phoneticFold(doc.secondaryText ?? "");
  const keywordsPhonetic = (doc.keywords ?? []).map((k) => phoneticFold(k)).join(" ");

  const allPhoneticWords = Array.from(
    new Set(
      `${primaryPhonetic} ${secondaryPhonetic} ${keywordsPhonetic}`
        .split(" ")
        .filter((w) => w.length >= 2)
    )
  );

  let score = 0;

  // 1. Exact phrase matches
  if (parsed.cleaned && parsed.cleaned.length >= 2) {
    if (primaryNorm === parsed.cleaned || primaryPhonetic === parsed.phoneticCleaned) {
      score += 110;
    } else if (primaryNorm.includes(parsed.cleaned) || (parsed.phoneticCleaned && primaryPhonetic.includes(parsed.phoneticCleaned))) {
      score += 75;
    } else if (keywordsNorm.includes(parsed.cleaned) || (parsed.phoneticCleaned && keywordsPhonetic.includes(parsed.phoneticCleaned))) {
      score += 65;
    } else if (secondaryNorm.includes(parsed.cleaned) || (parsed.phoneticCleaned && secondaryPhonetic.includes(parsed.phoneticCleaned))) {
      score += 45;
    }
  }

  // 2. Token + synonym + fuzzy matching
  if (parsed.phoneticTokens.length > 0) {
    let matchedTokens = 0;
    for (const token of parsed.phoneticTokens) {
      const variants = expandSynonyms(token);
      let tokenBest = 0;

      for (const variant of variants) {
        const isDirect = variant === token;
        const mult = isDirect ? 1 : 0.8;

        if (primaryPhonetic.split(" ").includes(variant)) {
          tokenBest = Math.max(tokenBest, 38 * mult);
        } else if (keywordsPhonetic.split(" ").includes(variant)) {
          tokenBest = Math.max(tokenBest, 34 * mult);
        } else if (primaryPhonetic.includes(variant) && variant.length >= 3) {
          tokenBest = Math.max(tokenBest, 26 * mult);
        } else if (keywordsPhonetic.includes(variant) && variant.length >= 3) {
          tokenBest = Math.max(tokenBest, 24 * mult);
        } else if (secondaryPhonetic.includes(variant) && variant.length >= 3) {
          tokenBest = Math.max(tokenBest, 18 * mult);
        } else if (isDirect && token.length >= 4) {
          // Fuzzy tolerance for speech misspellings
          for (const word of allPhoneticWords) {
            if (Math.abs(word.length - token.length) <= 2) {
              const dist = levenshteinDistance(token, word);
              const maxDist = token.length >= 7 ? 2 : 1;
              if (dist <= maxDist) {
                tokenBest = Math.max(tokenBest, dist === 1 ? 22 : 14);
              }
            }
          }
        }
      }

      if (tokenBest > 0) {
        matchedTokens++;
        score += tokenBest;
      }
    }

    // Coverage bonus if all query tokens matched
    if (matchedTokens === parsed.phoneticTokens.length && parsed.phoneticTokens.length > 1) {
      score += 20;
    }
  }

  return Math.round(score);
}
