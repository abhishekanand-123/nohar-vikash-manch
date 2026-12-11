// Shared pure-ESM bilingual (Hindi Devanagari + English) SEO blog slug generator.
// Used by the React frontend, voice assistant, build-time sitemap script, and Netlify sitemap function.

const DEVANAGARI_VOWELS = {
  अ: "a",
  आ: "a",
  इ: "i",
  ई: "i",
  उ: "u",
  ऊ: "u",
  ऋ: "ri",
  ए: "e",
  ऐ: "ai",
  ओ: "o",
  औ: "au",
  ऑ: "o",
  अं: "an",
  अः: "ah",
};

const DEVANAGARI_MATRAS = {
  "ा": "a",
  "ि": "i",
  "ी": "i",
  "ु": "u",
  "ू": "u",
  "ृ": "ri",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
  "ॉ": "o",
  "ॅ": "e",
  "ं": "n",
  "ँ": "n",
  "ः": "h",
};

const DEVANAGARI_CONSONANTS = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "n",
  च: "ch",
  छ: "chh",
  ज: "j",
  झ: "jh",
  ञ: "n",
  ट: "t",
  ठ: "th",
  ड: "d",
  ढ: "dh",
  ण: "n",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ल: "l",
  व: "v",
  श: "sh",
  ष: "sh",
  स: "s",
  ह: "h",
  क़: "k",
  ख़: "kh",
  ग़: "g",
  ज़: "j",
  ड़: "d",
  ढ़: "dh",
  फ़: "f",
  य़: "y",
};

const DEVANAGARI_DIGITS = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const VIRAMA = "्";
const NUKTA = "़";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Checks whether a route parameter looks like a Supabase UUID.
 */
export function isUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

/**
 * Converts Devanagari words inside mixed text into approximate Romanized Hinglish
 * while leaving Latin characters intact.
 */
export function transliterateDevanagariToRoman(input) {
  if (!input) return "";
  let out = "";
  const chars = Array.from(String(input));

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }

    if (DEVANAGARI_VOWELS[ch]) {
      out += DEVANAGARI_VOWELS[ch];
      continue;
    }

    if (DEVANAGARI_MATRAS[ch]) {
      out += DEVANAGARI_MATRAS[ch];
      continue;
    }

    if (ch === VIRAMA || ch === NUKTA || ch === "ऽ") {
      continue;
    }

    if (ch === "।" || ch === "॥") {
      out += " ";
      continue;
    }

    // Handle common ज्ञ conjunct cleanly ("gy") when appearing as ज + ् + ञ
    if (ch === "ज" && next === VIRAMA && chars[i + 2] === "ञ") {
      out += "gy";
      i += 2;
      const afterConjunct = chars[i + 1];
      if (afterConjunct && !DEVANAGARI_MATRAS[afterConjunct] && (DEVANAGARI_CONSONANTS[afterConjunct] || DEVANAGARI_VOWELS[afterConjunct])) {
        out += "a";
      }
      continue;
    }

    // Handle nukta combinations like ज़, फ़, ड़
    const combined = next === NUKTA ? ch + next : ch;
    const baseConsonant = DEVANAGARI_CONSONANTS[combined] ?? DEVANAGARI_CONSONANTS[ch];
    if (next === NUKTA && DEVANAGARI_CONSONANTS[combined]) {
      i++;
    }

    if (baseConsonant) {
      out += baseConsonant;
      const after = chars[i + 1];
      if (after === VIRAMA) {
        i++;
      } else if (after && DEVANAGARI_MATRAS[after]) {
        // matra added on next iteration
      } else if (after && (DEVANAGARI_CONSONANTS[after] || DEVANAGARI_VOWELS[after])) {
        out += "a";
      }
      continue;
    }

    out += ch;
  }

  return out;
}

/**
 * Generates a clean, URL-safe, SEO-friendly ASCII slug from a Hindi/English blog title.
 */
export function createBlogSlug(title, fallbackId = "") {
  const normalizedLatin = String(title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");

  const romanized = transliterateDevanagariToRoman(normalizedLatin)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  let slug = romanized;
  if (slug.length > 90) {
    const cut = slug.slice(0, 90);
    const lastDash = cut.lastIndexOf("-");
    slug = lastDash > 30 ? cut.slice(0, lastDash) : cut;
    slug = slug.replace(/-+$/g, "");
  }

  if (slug) return slug;
  const fallback = String(fallbackId || "").trim().slice(0, 8);
  return fallback ? `post-${fallback}` : "post";
}

/**
 * Returns the slug for a blog post, appending a short ID suffix ONLY if another
 * post in `allPosts` resolves to the exact same base slug.
 */
export function getBlogSlug(post, allPosts = null) {
  if (!post) return "post";
  const base = createBlogSlug(post.title, post.id);
  if (!Array.isArray(allPosts) || !post.id) return base;

  let firstMatchId = null;
  let duplicateCount = 0;
  for (const item of allPosts) {
    if (!item) continue;
    if (createBlogSlug(item.title, item.id) === base) {
      if (!firstMatchId) firstMatchId = item.id;
      duplicateCount++;
    }
  }

  if (duplicateCount > 1 && firstMatchId !== post.id) {
    return `${base}--${String(post.id).slice(0, 6)}`;
  }
  return base;
}

/**
 * Returns the canonical frontend path `/festivals/<title-slug>` for a blog post.
 */
export function getBlogPath(post, allPosts = null) {
  return `/festivals/${getBlogSlug(post, allPosts)}`;
}

/**
 * Resolves a blog post from a collection using either an exact ID or a title slug.
 */
export function findBlogBySlugOrId(blogs, slugOrId) {
  if (!Array.isArray(blogs) || !slugOrId) return null;
  const target = decodeURIComponent(String(slugOrId)).trim();
  const normalizedTarget = target.toLowerCase();

  const byId = blogs.find((b) => String(b.id) === target);
  if (byId) return byId;

  const byUniqueSlug = blogs.find((b) => getBlogSlug(b, blogs) === normalizedTarget);
  if (byUniqueSlug) return byUniqueSlug;

  const byBaseSlug = blogs.find((b) => createBlogSlug(b.title, b.id) === normalizedTarget);
  if (byBaseSlug) return byBaseSlug;

  const suffixIdx = normalizedTarget.lastIndexOf("--");
  if (suffixIdx > 0) {
    const basePart = normalizedTarget.slice(0, suffixIdx);
    const idPrefix = normalizedTarget.slice(suffixIdx + 2);
    const byPrefixed = blogs.find(
      (b) => createBlogSlug(b.title, b.id) === basePart && String(b.id).toLowerCase().startsWith(idPrefix)
    );
    if (byPrefixed) return byPrefixed;
  }

  return null;
}
