import {
  JobCategory,
  JobCategoryMeta,
  JobFaqItem,
  JobItem,
  JobMarqueeAlert,
  JobQuickHighlight,
  JobRegion,
} from "./types";

export const JOB_CATEGORIES: JobCategoryMeta[] = [
  {
    id: "latestjob",
    label: "Latest Jobs",
    labelHi: "ताज़ा सरकारी नौकरियां",
    description: "Online application forms for Central, State, Police, Bank, SSC, UPSC & Railway vacancies.",
    viewMoreUrl: "https://www.sarkariresult.com/latestjob/",
  },
  {
    id: "admitcard",
    label: "Admit Card",
    labelHi: "एडमिट कार्ड / परीक्षा शहर",
    description: "Exam city slips, PET/PST call letters, interview schedule & hall tickets.",
    viewMoreUrl: "https://www.sarkariresult.com/admitcard/",
  },
  {
    id: "result",
    label: "Results",
    labelHi: "सरकारी रिजल्ट / मेरिट लिस्ट",
    description: "Final selection lists, scorecards, cut-off marks, pre/mains results & exam calendars.",
    viewMoreUrl: "https://www.sarkariresult.com/result/",
  },
  {
    id: "answerkey",
    label: "Answer Key",
    labelHi: "उत्तर कुंजी (Answer Key)",
    description: "Official provisional & final answer keys, response sheets & objection links.",
    viewMoreUrl: "https://www.sarkariresult.com/answerkey/",
  },
  {
    id: "syllabus",
    label: "Syllabus",
    labelHi: "परीक्षा पाठ्यक्रम",
    description: "Topic-wise exam patterns, marking scheme & downloadable syllabus PDFs.",
    viewMoreUrl: "https://www.sarkariresult.com/syllabus/",
  },
  {
    id: "admission",
    label: "Admission",
    labelHi: "प्रवेश / काउंसलिंग",
    description: "Entrance forms, JEE/NEET/GATE/CUET/DELED/Polytechnic & school admission portals.",
    viewMoreUrl: "https://www.sarkariresult.com/admission/",
  },
  {
    id: "certificate",
    label: "Certificate",
    labelHi: "सर्टिफिकेट / वेरिफिकेशन",
    description: "TET/NET E-certificates, university provisional degrees & migration certificates.",
    viewMoreUrl: "https://www.sarkariresult.com/certificate/",
  },
  {
    id: "outsourcing",
    label: "Outsourcing / Offline Jobs",
    labelHi: "ऑफलाइन / संविदा भर्ती",
    description: "District-wise ECCE Educator, KGBV, internship & offline postal recruitment notices.",
    viewMoreUrl: "https://www.sarkariresult.com/outsourcing/",
  },
  {
    id: "important",
    label: "Important Services",
    labelHi: "महत्वपूर्ण पोर्टल व फॉर्म",
    description: "OTR registration, Voter ID download, CCC online form, UP Scholarship & citizen e-KYC.",
    viewMoreUrl: "https://www.sarkariresult.com/important/",
  },
];

export const SARKARI_FAQS: JobFaqItem[] = [
  {
    question: "How do I check the latest Government Job notifications?",
    answer:
      "Open the Latest Jobs category card or use the search bar above to filter vacancies by state (Bihar, UP, Central, Delhi, Rajasthan) or exam board (UPSC, SSC, BPSC, UPPRPB, Railway).",
  },
  {
    question: "How can I download my Admit Card or Exam City Slip?",
    answer:
      "Select your exam from the Admit Card section to open its detail page, check the Important Dates & Exam Schedule, and follow the direct official download link.",
  },
  {
    question: "How can I view my Exam Result and Scorecard?",
    answer:
      "Browse the Results section, open your exam's summary card, and click the Result / Cutoff / Merit List link provided under Useful Important Links.",
  },
  {
    question: "Is any registration or fee required to access job updates here?",
    answer:
      "No. Every recruitment summary, exam date alert, syllabus, and official link on Nohar Vikash Manch's Sarkari Portal is 100% free without registration.",
  },
  {
    question: "Can I update this scoreboard manually with fresh HTML?",
    answer:
      "Yes! Use the HTML Extractor button at the top to paste a fresh SarkariResult HTML snapshot anytime, or rely on automatic background sync via permitted public feeds.",
  },
  {
    question: "Should I verify details with official government notifications?",
    answer:
      "Always verify application fees, age limits, eligibility criteria, and deadlines against the official department PDF linked on the detail page before applying.",
  },
];

function decodeHtmlEntities(input: string): string {
  return String(input || "")
    .replace(/&amp;/g, "&")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8217;/g, "'")
    .replace(/&#038;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&reg;/gi, "®")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function createJobId(url: string, title = ""): string {
  try {
    const parsed = new URL(url, "https://www.sarkariresult.com");
    const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (cleanPath && parsed.hostname.includes("sarkariresult.com")) {
      return cleanPath
        .toLowerCase()
        .replace(/[^a-z0-9/_-]+/g, "-")
        .replace(/\//g, "__");
    }
    const hostSlug = parsed.hostname.replace(/^www\./, "").replace(/[^a-z0-9]+/gi, "-");
    const pathSlug = cleanPath.replace(/[^a-z0-9]+/gi, "-").slice(0, 48);
    const titleSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    return `ext__${hostSlug}__${pathSlug || titleSlug || "post"}`.replace(/-+/g, "-");
  } catch {
    return (
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 72) || "job-post"
    );
  }
}

export function reconstructUrlFromJobId(id: string): string | null {
  const clean = String(id || "").trim();
  if (!clean || clean.startsWith("ext__")) return null;
  if (clean.includes("__")) {
    return `https://www.sarkariresult.com/${clean.replace(/__/g, "/")}/`;
  }
  return null;
}

export function inferJobCategory(title: string, fallback: JobCategory = "latestjob"): JobCategory {
  const t = title.toLowerCase();
  if (/\banswer\s*key\b/.test(t)) return "answerkey";
  if (/\bsyllabus\b/.test(t)) return "syllabus";
  if (/\badmit\s*card\b|\bexam\s*city\b|\bexam\s*date\b|\binterview\s*letter\b|\bpet\s*\/?\s*pst\b|\bpay\s*mains\s*exam\s*fees\b|\bexam\s*notice\b|\bexam\s*schedule\b/.test(t)) {
    return "admitcard";
  }
  if (/\bresult\b|\bscore\s*card\b|\bscorecard\b|\bwaiting\s*list\b|\btime\s*table\b|\bexam\s*calendar\b/.test(t)) {
    return "result";
  }
  if (/\bcertificate\b|\bmigration\b|\bprovisional\b|\bdegree\b/.test(t)) return "certificate";
  if (/\badmission\b|\bcounselling\b|\bcounseling\b|\bjeemain\b|\bneet\b|\bgate\b|\bjam\b|\bcmat\b|\bcat\b|\bclat\b|\bdeled\b|\bpolytechnic\b|\baissee\b|\bacccee\b|\bshrestha\b|\bniftee\b/.test(t)) {
    return "admission";
  }
  if (/\boffline\s*form\b|\boutsourcing\b|\becce\b|\bkgbv\b|\bpaid\s*inter/i.test(t)) {
    return "outsourcing";
  }
  if (/\botr\b|\bepic\b|\be\s*kyc\b|\be-dossier\b|\bself\s*enumeration\b|\brojg[a]r\b|\bregistration\b|\bnielit\s*ccc\b/.test(t)) {
    return "important";
  }
  return fallback;
}

export function inferJobRegion(title: string, url = ""): JobRegion {
  const hay = `${title} ${url}`.toLowerCase();
  if (/\bbihar\b|\bbpsc\b|\bbseb\b|\bbssc\b|\bbpsssc\b|\bcsbc\b|\bpatna\b|\bsav\s*jamui\b/.test(hay)) {
    return "bihar";
  }
  if (/\bup\b|\buttar pradesh\b|\bupsssc\b|\buppsc\b|\buptet\b|\bupessc\b|\ballahabad\b|\bupprpb\b|\bupbocw\b|\bupdeled\b|\blucknow\b|\bprayagraj\b|\bvaranasi\b|\bkanpur\b|\bmeerut\b|\bjaunpur\b|\bupcisb\b/.test(hay)) {
    return "up";
  }
  if (/\bdelhi\b|\bdsssb\b|\bdshm\b|\bsupreme court\b/.test(hay)) {
    return "delhi";
  }
  if (/\brajasthan\b|\brpsc\b|\brssb\b|\brvunl\b|\bkurukshetra\b/.test(hay)) {
    return "rajasthan";
  }
  if (/\bupsc\b|\bssc\b|\brailway\b|\brrb\b|\brrc\b|\bibps\b|\bsbi\b|\brbi\b|\bnta\b|\bcbse\b|\bkvs\b|\bnvs\b|\barmy\b|\bcoast guard\b|\bcisf\b|\bcrpf\b|\bbsf\b|\bssb\b|\bcsir\b|\biit\b|\bdrdo\b|\bcl[a]t\b|\baibe\b|\bnat\b|\besic\b/.test(hay)) {
    return "central";
  }
  return "other";
}

function mapHeadingToCategory(headingText: string): JobCategory | null {
  const h = headingText.toLowerCase();
  if (h.includes("result")) return "result";
  if (h.includes("admit card")) return "admitcard";
  if (h.includes("latest job")) return "latestjob";
  if (h.includes("answer key")) return "answerkey";
  if (h.includes("syllabus")) return "syllabus";
  if (h.includes("admission")) return "admission";
  if (h.includes("certificate")) return "certificate";
  if (h.includes("outsourcing") || h.includes("offline")) return "outsourcing";
  if (h.includes("important")) return "important";
  return null;
}

export function parseSarkariHomepageHtml(
  html: string,
  source: JobItem["source"] = "html-extractor"
): {
  highlights: JobQuickHighlight[];
  marqueeAlerts: JobMarqueeAlert[];
  items: JobItem[];
} {
  const raw = String(html || "");
  if (!raw.trim()) {
    return { highlights: [], marqueeAlerts: [], items: [] };
  }

  const highlights: JobQuickHighlight[] = [];
  const marqueeAlerts: JobMarqueeAlert[] = [];
  const items: JobItem[] = [];
  const seenHighlightIds = new Set<string>();
  const seenMarqueeIds = new Set<string>();

  // 1. Parse Top 8 Highlight Boxes (.job-grid / .job-box)
  const jobGridMatch = raw.match(/<div[^>]*class=["'][^"']*job-grid[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
  const gridHtml = jobGridMatch ? jobGridMatch[1] : raw;
  const boxLinkRegex = /<div[^>]*class=["'][^"']*job-box[^"']*["'][^>]*>\s*<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = boxLinkRegex.exec(gridHtml)) !== null) {
    const url = match[1].trim();
    const title = decodeHtmlEntities(match[2]);
    if (!url || !title) continue;
    const id = createJobId(url, title);
    if (seenHighlightIds.has(id)) continue;
    seenHighlightIds.add(id);
    highlights.push({
      id,
      title,
      url,
      category: inferJobCategory(title, "latestjob"),
      tag: title.toLowerCase().includes("admit card") ? "Admit Card" : "Apply Online",
    });
  }

  // 2. Parse Marquee Alerts (#marquee1 / <marquee>)
  const marqueeRegex = /<marquee[^>]*>([\s\S]*?)<\/marquee>/gi;
  while ((match = marqueeRegex.exec(raw)) !== null) {
    const inner = match[1];
    const linkRe = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let lm: RegExpExecArray | null;
    while ((lm = linkRe.exec(inner)) !== null) {
      const url = lm[1].trim();
      const title = decodeHtmlEntities(lm[2]);
      if (!url || !title) continue;
      const id = createJobId(url, title);
      if (seenMarqueeIds.has(id)) continue;
      seenMarqueeIds.add(id);
      marqueeAlerts.push({
        id,
        title,
        url,
        category: inferJobCategory(title, "latestjob"),
      });
    }
  }

  // 3. Parse Category Lists (<p class="gb-headline ...">Title</p> followed by <ul class="sarkari-quick-list">...</ul>)
  const listSectionRegex = /<p[^>]*class=["'][^"']*gb-headline[^"']*["'][^>]*>([\s\S]*?)<\/p>\s*<ul[^>]*class=["'][^"']*sarkari-quick-list[^"']*["'][^>]*>([\s\S]*?)<\/ul>/gi;
  const seenItemKey = new Set<string>();
  while ((match = listSectionRegex.exec(raw)) !== null) {
    const headingText = decodeHtmlEntities(match[1]);
    const category = mapHeadingToCategory(headingText);
    if (!category) continue;

    const ulHtml = match[2];
    const liLinkRe = /<li[^>]*>\s*<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/li>/gi;
    let itemMatch: RegExpExecArray | null;
    while ((itemMatch = liLinkRe.exec(ulHtml)) !== null) {
      const url = itemMatch[1].trim();
      const title = decodeHtmlEntities(itemMatch[2]);
      if (!url || !title) continue;
      const id = createJobId(url, title);
      const dedupeKey = `${category}:${id}`;
      if (seenItemKey.has(dedupeKey)) continue;
      seenItemKey.add(dedupeKey);
      items.push({
        id,
        title,
        url,
        category,
        region: inferJobRegion(title, url),
        isExternalRedirect: !url.includes("sarkariresult.com"),
        source,
      });
    }
  }

  return { highlights, marqueeAlerts, items };
}

function makeItem(
  title: string,
  url: string,
  category: JobCategory,
  isNew = false
): JobItem {
  return {
    id: createJobId(url, title),
    title,
    url,
    category,
    region: inferJobRegion(title, url),
    isNew,
    isExternalRedirect: !url.includes("sarkariresult.com"),
    source: "snapshot",
  };
}

export const INITIAL_JOBS_SNAPSHOT: {
  highlights: JobQuickHighlight[];
  marqueeAlerts: JobMarqueeAlert[];
  items: JobItem[];
} = {
  highlights: [
    {
      id: createJobId("https://www.sarkariresult.com/2026/uptet-10-2026-feb27exam/"),
      title: "UPTET Feb 2027 Apply Online",
      url: "https://www.sarkariresult.com/2026/uptet-10-2026-feb27exam/",
      category: "latestjob",
      tag: "Apply Online",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2027/up-police-sub-inspector-dec26/"),
      title: "UP Police Sub Inspector SI Apply Online",
      url: "https://www.sarkariresult.com/2027/up-police-sub-inspector-dec26/",
      category: "latestjob",
      tag: "1668 Posts",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2027/upsc-nda-first-2027/"),
      title: "UPSC NDA I 2027 Apply Online",
      url: "https://www.sarkariresult.com/2027/upsc-nda-first-2027/",
      category: "latestjob",
      tag: "UPSC",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/"),
      title: "BPSC AEDO 2026 Apply Online",
      url: "https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/",
      category: "latestjob",
      tag: "Bihar",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2027/upsc-cds-i-2027/"),
      title: "UPSC CDS I 2027 Apply Online",
      url: "https://www.sarkariresult.com/2027/upsc-cds-i-2027/",
      category: "latestjob",
      tag: "UPSC",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/uppsc-civil-judge-pcs-j-nov-26/"),
      title: "UPPSC Civil Judge PCS J Apply Online",
      url: "https://www.sarkariresult.com/2026/uppsc-civil-judge-pcs-j-nov-26/",
      category: "latestjob",
      tag: "UPPSC",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/upessc-up-pgt-teacher-sept26/"),
      title: "UP PGT Teacher 2026 Admit Card",
      url: "https://www.sarkariresult.com/2026/upessc-up-pgt-teacher-sept26/",
      category: "admitcard",
      tag: "Admit Card",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/ctet-september-2026/"),
      title: "CTET 2026 Admit Card",
      url: "https://www.sarkariresult.com/2026/ctet-september-2026/",
      category: "admitcard",
      tag: "Admit Card",
    },
  ],
  marqueeAlerts: [
    {
      id: createJobId("https://www.sarkariresult.com/2026/upsssc-lower-pcs-26-exam-oct26/"),
      title: "UPSSSC Lower PCS Inter Level Online Form 2026",
      url: "https://www.sarkariresult.com/2026/upsssc-lower-pcs-26-exam-oct26/",
      category: "latestjob",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/ctet-september-2026/"),
      title: "CTET 2026 Exam City Details",
      url: "https://www.sarkariresult.com/2026/ctet-september-2026/",
      category: "admitcard",
    },
    {
      id: createJobId("https://www.sarkariresult.com/railway/nta-csir-ugc-net-dec2026/"),
      title: "NTA CSIR UGC NET Exam City 2026",
      url: "https://www.sarkariresult.com/railway/nta-csir-ugc-net-dec2026/",
      category: "admitcard",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/uppsc-2026-pre-exam/"),
      title: "UPPSC Pre 2026 Admit Card",
      url: "https://www.sarkariresult.com/2026/uppsc-2026-pre-exam/",
      category: "admitcard",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/ahc-ro-aro-ca-june2026/"),
      title: "Allahabad HC RO / ARO Admit Card 2026",
      url: "https://www.sarkariresult.com/2026/ahc-ro-aro-ca-june2026/",
      category: "admitcard",
    },
    {
      id: createJobId("https://www.sarkariresult.com/railway/nta-ugc-net-december2026/"),
      title: "NTA UGC NET Exam City 2026",
      url: "https://www.sarkariresult.com/railway/nta-ugc-net-december2026/",
      category: "admitcard",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/"),
      title: "BPSC AEDO Online Form 2026",
      url: "https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/",
      category: "latestjob",
    },
    {
      id: createJobId("https://www.sarkariresult.com/2026/haryana-htet-dec2026/"),
      title: "HTET 2026 Online Form",
      url: "https://www.sarkariresult.com/2026/haryana-htet-dec2026/",
      category: "latestjob",
    },
  ],
  items: [
    // RESULT
    makeItem("DSSSB Latest Result 2026", "https://www.sarkariresult.com/delhi/dsssb-latest-result/", "result", true),
    makeItem("Rajasthan RSSB REET Upper Primary Teacher Level 2 Final Result 2026", "https://rssb.rajasthan.gov.in/results", "result", true),
    makeItem("UPSC IES ISS Final Result 2026", "https://www.sarkariresult.com/upsc/upsc-ies-iss-2026/", "result", true),
    makeItem("National Insurance NICL Administrative Officers AO Pre Result 2026", "https://www.sarkariresult.com/2026/nicl-ao-oct2026/", "result"),
    makeItem("IBPS Probationary Officer PO 16th Mains Result 2026", "https://www.sarkariresult.com/2026/ibps-po-xvi-mt-june26/", "result"),
    makeItem("CBSE KVS / NVS Teaching, Non Teaching Post Final Result 2026", "https://www.sarkariresult.com/2025/cbse-kvs-nvs-2025/", "result"),
    makeItem("Union Bank of India UBI Specialist Officers SO Result 2026", "https://www.sarkariresult.com/2026/union-bank-of-india-ubi-so-july26/", "result"),
    makeItem("Bihar Board BSEB 10th, 12th Exam Time Table 2027", "https://www.sarkariresult.com/2027/bihar-board-2027/", "result"),
    makeItem("IBPS Clerk 16th Pre Result 2026", "https://www.sarkariresult.com/2026/ibps-clerk-16th-august26/", "result"),
    makeItem("Bihar SAV Jamui Class VI 6th Admission 2027 Result", "https://www.sarkariresult.com/2026/sav-class-6th-admission-august26/", "result"),
    makeItem("Indian Army Agniveer Final Result 2026", "https://www.sarkariresult.com/rpsc/army-agniveer-2026/", "result"),
    makeItem("Bihar BPSC District Statistical Officer DSO Final Result 2026", "https://www.sarkariresult.com/bihar/bpsc-dso-38-2025/", "result"),

    // ADMIT CARD
    makeItem("CTET 2026 Admit Card", "https://www.sarkariresult.com/2026/ctet-september-2026/", "admitcard", true),
    makeItem("UPSC EPFO APFC Exam Schedule 2026", "https://www.sarkariresult.com/2026/upsc-epfo-apfc-august26/", "admitcard", true),
    makeItem("Railway RRB NTPC 10+2 Under Graduate Exam Date 2026", "https://www.sarkariresult.com/railway/railway-rrb-ntpc-ug-level-07-2026/", "admitcard", true),
    makeItem("NTA UGC NET Admit Card 2026", "https://www.sarkariresult.com/railway/nta-ugc-net-december2026/", "admitcard"),
    makeItem("Bihar SAV Jamui Class VI 6th Mains Admit Card 2027", "https://www.sarkariresult.com/2026/sav-class-6th-admission-august26/", "admitcard"),
    makeItem("Allahabad High Court RO / ARO, Computer Assistant Admit Card 2026", "https://www.sarkariresult.com/2026/ahc-ro-aro-ca-june2026/", "admitcard"),
    makeItem("UPESSC UP PGT 2026 Exam City Details", "https://www.sarkariresult.com/2026/upessc-up-pgt-teacher-sept26/", "admitcard"),
    makeItem("Rajasthan RPSC RAS Pre Admit Card 2026", "https://www.sarkariresult.com/2026/rpsc-ras-2026/", "admitcard"),
    makeItem("UPPSC Pre 2026 Admit Card", "https://www.sarkariresult.com/2026/uppsc-2026-pre-exam/", "admitcard"),
    makeItem("Railway RRB NTPC Graduate Level Exam Date 2026", "https://www.sarkariresult.com/2026/rrb-ntpc-graduate-cen-06-2026/", "admitcard"),
    makeItem("SSC 10+2 CHSL Tier 1 Admit Card 2026", "https://www.sarkariresult.com/2026/ssc-chsl-2026-sep/", "admitcard"),
    makeItem("Bihar STET Admit Card 2026", "https://www.sarkariresult.com/2026/bseb-stet-august26/", "admitcard"),

    // LATEST JOB
    makeItem("UP Police Sub Inspector SI Online Form 2026 (1668 Post)", "https://www.sarkariresult.com/2027/up-police-sub-inspector-dec26/", "latestjob", true),
    makeItem("Jammu and Kashmir Bank Apprentices Online Form 2026 (614 Post)", "https://www.sarkariresult.com/2026/jk-bank-apprentices-2026/", "latestjob", true),
    makeItem("UPTET February 2027 Exam Online Form 2026", "https://www.sarkariresult.com/2026/uptet-10-2026-feb27exam/", "latestjob", true),
    makeItem("Bihar BPSC AEDO Online Form 2026", "https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/", "latestjob", true),
    makeItem("RBI Officers Grade A Online Form 2026", "https://www.sarkariresult.com/2026/rbi-officers-grade-a-dec26/", "latestjob"),
    makeItem("UPPSC Civil Judge PCS J Online Form 2026", "https://www.sarkariresult.com/2026/uppsc-civil-judge-pcs-j-nov-26/", "latestjob"),
    makeItem("National Seeds Corporation NSC Various Post Online Form 2026", "https://www.sarkariresult.com/2026/nsc-various-post-dec26/", "latestjob"),
    makeItem("Indian Coast Guard Assistant Commandant Online Form 2026", "https://www.sarkariresult.com/2026/coast-guard-cgcat-2028/", "latestjob"),
    makeItem("Bihar BPSC District Arts and Culture Officer Online Form 2026", "https://www.sarkariresult.com/2026/bpsc-art-and-culture-dec206/", "latestjob"),
    makeItem("UPSC CDS I Online Form 2027", "https://www.sarkariresult.com/2027/upsc-cds-i-2027/", "latestjob"),
    makeItem("UPSC NDA I Online Form 2027", "https://www.sarkariresult.com/2027/upsc-nda-first-2027/", "latestjob"),
    makeItem("MDNL Various Post Offline Form 2026", "https://www.sarkariresult.com/2026/mdnl-various-post-dec2026/", "latestjob"),

    // ANSWER KEY
    makeItem("CLAT 2027 Admission Answer Key 2026", "https://www.sarkariresult.com/2026/clat-admission-jul26/", "answerkey", true),
    makeItem("SSC Junior Engineer JE Paper - 1 Answer Key 2026", "https://www.sarkariresult.com/2026/ssc-junior-engineer-2026/", "answerkey", true),
    makeItem("Bihar Secondary Teacher Eligibility Test BSEB STET Answer Key 2026", "https://www.sarkariresult.com/2026/bseb-stet-august26/", "answerkey"),
    makeItem("Railway RRB Paramedical CEN 05/2026 Answer Key", "https://www.sarkariresult.com/2026/railway-rrb-paramedical-cen-05-2026/", "answerkey"),
    makeItem("BSF Constable Tradesman CBT Answer Key 2026", "https://www.sarkariresult.com/2026/bsf-constable-tradesman-nov26/", "answerkey"),
    makeItem("Rajasthan RPSC RAS Pre Answer Key 2026", "https://www.sarkariresult.com/2026/rpsc-ras-2026/", "answerkey"),
    makeItem("IIM CAT Entrance Answer Key 2026", "https://www.sarkariresult.com/2026/iim-cat-jul26/", "answerkey"),
    makeItem("All India Bar Exam AIBE 22nd XXII Answer Key 2026", "https://www.sarkariresult.com/2026/aibe-22nd-august26/", "answerkey"),

    // SYLLABUS
    makeItem("UPPSC Civil Judge PCS J Pre Mains Syllabus 2026", "https://www.sarkariresult.com/2026/uppsc-civil-judge-pcs-j-nov-26/", "syllabus", true),
    makeItem("UPSSSC 10+2 Inter Level Lower PCS Syllabus 2026", "https://www.sarkariresult.com/2026/upsssc-lower-pcs-26-exam-oct26/", "syllabus"),
    makeItem("SSC 10+2 CHSL Tier I, Tier II Exam Syllabus 2026", "https://www.sarkariresult.com/2026/ssc-chsl-2026-sep/", "syllabus"),
    makeItem("SSC Junior Engineer JE 2026 Paper I & II Exam Syllabus", "https://www.sarkariresult.com/2026/ssc-junior-engineer-2026/", "syllabus"),
    makeItem("Patna High Court Technical Assistant Syllabus 2026", "https://www.sarkariresult.com/bihar/phc-technical-assistant-01-2026/", "syllabus"),
    makeItem("UPTET 2026 Syllabus", "https://www.sarkariresult.com/2026/uptet-2026/", "syllabus"),

    // ADMISSION
    makeItem("NTA All India Sainik School AISSEE 2027 Online Form", "https://www.sarkariresult.com/2027/nta-aissee-2027/", "admission", true),
    makeItem("BSEB Bihar DELED Admission Online Form 2027", "https://www.sarkariresult.com/2027/bihar-bseb-deled-dec27/", "admission", true),
    makeItem("UP Polytechnic JEECUP Admission Online Form 2027", "https://www.sarkariresult.com/2027/up-polytechnic-jeecup-2027/", "admission"),
    makeItem("NTA JEEMAIN 2027 Online Form", "https://www.sarkariresult.com/2027/nta-jeemain-session1-jan27/", "admission"),
    makeItem("IIT GATE 2027 Online Form | Re-Open", "https://www.sarkariresult.com/2027/gate-2027/", "admission"),
    makeItem("Bihar Library Eligibility Test BLET Online Form 2026", "https://www.sarkariresult.com/2026/blet-september26/", "admission"),

    // CERTIFICATE
    makeItem("UPESSC UP Special TET E-Certificate 2026", "https://www.sarkariresult.com/2026/up-special-tet-exam/", "certificate", true),
    makeItem("NTA UGC NET June 2026 E Certificate Download", "https://www.sarkariresult.com/2026/nta-ugc-net-june-2026/", "certificate"),
    makeItem("CTET February 2026 Certificate Download", "https://www.sarkariresult.com/2026/ctet-feb-2026/", "certificate"),
    makeItem("UPTET 2026 Certificate Download", "https://www.sarkariresult.com/2026/uptet-2026/", "certificate"),

    // OUTSOURCING / OFFLINE JOBS
    makeItem("UPBOCW Computer Operator Online Form 2026", "https://www.sarkariresult.com/2026/upbocw-computer-operator-aug26/", "outsourcing", true),
    makeItem("KGBV Amroha Various Post Recruitment 2026", "https://www.sarkariresult.com/2026/kgbv-amroha-various-post-dec26/", "outsourcing"),
    makeItem("DRDO IRDE Paid Internship Offline Form 2026", "https://www.sarkariresult.com/2026/drdo-irde-paid-intership-2026/", "outsourcing"),
    makeItem("Coconut Development Board Staff Car Driver Offline Form 2026", "https://www.sarkariresult.com/2026/cdb-offline-driver-form-nov2026/", "outsourcing"),

    // IMPORTANT
    makeItem("Voter ID EPIC Download 2026", "https://tinyurl.com/z3mmsa96", "important", true),
    makeItem("UP Tablet E KYC Portal", "https://tinyurl.com/483tjp28", "important"),
    makeItem("NIELIT CCC Exam Online Form 2026", "https://www.sarkariresult.com/2026/nielit-ccc-july26/", "important"),
    makeItem("SSC OTR Online Form 2024", "https://www.sarkariresult.com/ssc/ssc-one-time-registration-otr/", "important"),
  ],
};
