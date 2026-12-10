import { VoiceAction, VoicePageTarget, VoiceResultKind } from "./types";
import { ParsedVoiceQuery, phoneticFold } from "./textMatcher";

export const PUBLIC_PAGE_TARGETS: VoicePageTarget[] = [
  {
    id: "page-home",
    path: "/",
    titleHi: "मुख्य पृष्ठ (Home Page)",
    titleEn: "Home Page",
    descriptionHi: "ग्राम नोहर का मुख्य पोर्टल, ग्राम परिचय, डॉक्टर डायरेक्टरी और नक्शा",
    descriptionEn: "Main Nohar village portal, overview, doctors directory & village map",
    badge: "पेज • Home",
    keywords: [
      "home",
      "main",
      "start",
      "index",
      "mukhya",
      "mukhya prishth",
      "ghar",
      "shuru",
      "मुख्य पृष्ठ",
      "मुख्य",
      "होम",
      "घर",
      "शुरू",
    ],
  },
  {
    id: "page-festivals",
    path: "/festivals",
    titleHi: "त्योहार, समाचार एवं सामुदायिक पोस्ट",
    titleEn: "Festivals, Village News & Posts",
    descriptionHi: "गाँव के ताज़ा समाचार, ब्लॉग पोस्ट, दुर्गा पूजा, छठ, होली, दिवाली व आयोजन",
    descriptionEn: "Community blog posts, village news, festival stories & upcoming events",
    badge: "पेज • समाचार / त्योहार",
    keywords: [
      "festival",
      "festivals",
      "tyohar",
      "news",
      "samachar",
      "khabar",
      "blog",
      "blogs",
      "post",
      "posts",
      "community",
      "durga puja",
      "chhath",
      "holi",
      "diwali",
      "kali puja",
      "janmashtami",
      "त्योहार",
      "समाचार",
      "खबर",
      "न्यूज़",
      "ब्लॉग",
      "पोस्ट",
      "दुर्गा पूजा",
      "छठ",
      "होली",
      "दिवाली",
    ],
  },
  {
    id: "page-events",
    path: "/festivals#village-events",
    titleHi: "गाँव के कार्यक्रम एवं आयोजन (Events)",
    titleEn: "Village Events & Programs",
    descriptionHi: "आने वाले ग्राम आयोजन, सांस्कृतिक कार्यक्रम व तिथियां",
    descriptionEn: "Upcoming village events, schedules, and community celebrations",
    badge: "सेक्शन • Events",
    keywords: [
      "event",
      "events",
      "karyakram",
      "ayojan",
      "program",
      "mela",
      "upcoming",
      "कार्यक्रम",
      "आयोजन",
      "इवेंट्स",
      "मेला",
    ],
  },
  {
    id: "page-ramnavami",
    path: "/ramnavami",
    titleHi: "रामनवमी महोत्सव (Ramnavami)",
    titleEn: "Ramnavami Mahotsav",
    descriptionHi: "लक्ष्मी नारायण आस्थान में 3 दिवसीय महापूजा, अष्टजाम, शोभायात्रा व भंडारा",
    descriptionEn: "3-day Ramnavami puja, Ashtajam, Shobha Yatra, and community Bhandara",
    badge: "पेज • रामनवमी",
    keywords: [
      "ramnavami",
      "ram navami",
      "ramnavmi",
      "ashtajam",
      "astajam",
      "bhandara",
      "shobhayatra",
      "lakshmi narayan",
      "रामनवमी",
      "राम नवमी",
      "अष्टजाम",
      "भंडारा",
      "शोभायात्रा",
      "आस्थान",
    ],
  },
  {
    id: "page-about",
    path: "/about",
    titleHi: "हमारे बारे में (About Us)",
    titleEn: "About Nohar Vikash Yuvak Sangh",
    descriptionHi: "नोहर विकास युवक संघ का उद्देश्य, परिचय और समिति के सदस्य",
    descriptionEn: "Mission, vision, and committee members of Nohar Vikash Yuvak Sangh",
    badge: "पेज • परिचय",
    keywords: [
      "about",
      "about us",
      "parichay",
      "hamare bare",
      "sangh",
      "yuvak sangh",
      "mission",
      "vision",
      "हमारे बारे में",
      "परिचय",
      "उद्देश्य",
      "संघ",
    ],
  },
  {
    id: "page-members",
    path: "/about#members",
    titleHi: "समिति के सदस्य (Village Members)",
    titleEn: "Committee Members",
    descriptionHi: "नोहर विकास युवक संघ के सभी सदस्य और पदाधिकारी",
    descriptionEn: "Directory of Nohar Vikash Manch committee members and roles",
    badge: "सेक्शन • सदस्य",
    keywords: [
      "member",
      "members",
      "sadasya",
      "team",
      "committee",
      "samiti",
      "karyakarta",
      "adhyaksh",
      "सदस्य",
      "मेम्बर",
      "समिति",
      "टीम",
      "कार्यकर्ता",
    ],
  },
  {
    id: "page-gram-udyog",
    path: "/gram-udyog",
    titleHi: "ग्राम उद्योग एवं सेवा डायरेक्टरी",
    titleEn: "Gram Udyog & Village Services",
    descriptionHi: "गाँव के मिस्त्री, शिक्षक, इलेक्ट्रीशियन, प्लंबर, डॉक्टर व श्रमिकों के नंबर",
    descriptionEn: "Local teachers, masons, electricians, plumbers, health workers & labor directory",
    badge: "पेज • ग्राम उद्योग",
    keywords: [
      "gram udyog",
      "udyog",
      "service",
      "services",
      "seva",
      "mistri",
      "teacher",
      "electrician",
      "plumber",
      "labor",
      "majdoor",
      "karigar",
      "worker",
      "rojgar",
      "ग्राम उद्योग",
      "सेवा",
      "मिस्त्री",
      "शिक्षक",
      "इलेक्ट्रीशियन",
      "प्लंबर",
      "मजदूर",
      "कारीगर",
      "रोजगार",
    ],
  },
  {
    id: "page-lekha-jokha",
    path: "/lekha-jokha",
    titleHi: "लेखा-जोखा एवं आय-व्यय रिपोर्ट",
    titleEn: "Lekha-Jokha (Accounts & Reports)",
    descriptionHi: "वार्षिक आय-व्यय, ऑडिट रिपोर्ट PDF और सांस्कृतिक कार्यक्रम का पारदर्शी हिसाब",
    descriptionEn: "Annual income-expense PDFs, audit reports & cultural event financial records",
    badge: "पेज • लेखा-जोखा",
    keywords: [
      "lekha jokha",
      "lekha",
      "jokha",
      "hisab",
      "hisaab",
      "account",
      "accounts",
      "audit",
      "budget",
      "report",
      "pdf",
      "income",
      "expense",
      "लेखा जोखा",
      "लेखा-जोखा",
      "हिसाब",
      "आय व्यय",
      "रिपोर्ट",
      "ऑडिट",
      "बजट",
    ],
  },
  {
    id: "page-cricket",
    path: "/cricket",
    titleHi: "क्रिकेट लाइव स्कोर एवं शेड्यूल (Live Cricket)",
    titleEn: "Live Cricket Scoreboard & Schedule",
    descriptionHi: "अंतरराष्ट्रीय, टी20 लीग और ग्राम क्रिकेट मैचों का लाइव स्कोर व स्कोरकार्ड",
    descriptionEn: "Live cricket scores, upcoming match schedules, results & scorecards",
    badge: "पेज • क्रिकेट स्कोर",
    keywords: [
      "cricket score",
      "live cricket",
      "cricket",
      "scorecard",
      "kriket",
      "live score",
      "क्रिकेट",
      "क्रिकेट स्कोर",
      "लाइव स्कोर",
      "स्कोरकार्ड",
    ],
  },
  {
    id: "page-jobs",
    path: "/jobs",
    titleHi: "सरकारी नौकरी, रिजल्ट एवं एडमिट कार्ड (Sarkari Jobs)",
    titleEn: "Sarkari Jobs, Results & Admit Cards",
    descriptionHi: "ताज़ा सरकारी नौकरियां, रिजल्ट, एडमिट कार्ड, उत्तर कुंजी, सिलेबस और प्रवेश फॉर्म",
    descriptionEn: "Latest government job notifications, results, admit cards, answer keys & syllabus",
    badge: "पेज • सरकारी जॉब्स",
    keywords: [
      "sarkari result",
      "sarkari job",
      "sarkari jobs",
      "govt job",
      "government job",
      "vacancy",
      "admit card",
      "answer key",
      "syllabus",
      "naukri",
      "bharti",
      "सरकारी नौकरी",
      "सरकारी रिजल्ट",
      "रिजल्ट",
      "एडमिट कार्ड",
      "भर्ती",
      "फॉर्म",
    ],
  },
  {
    id: "page-sports",
    path: "/sports",
    titleHi: "खेल क्लब एवं टूर्नामेंट (Sports Club)",
    titleEn: "Village Sports Club",
    descriptionHi: "क्रिकेट टूर्नामेंट, फुटबॉल, कबड्डी और खेल प्रतियोगिताओं का विवरण",
    descriptionEn: "Village cricket tournaments, football, kabaddi & sports events",
    badge: "पेज • खेल क्लब",
    keywords: [
      "sports",
      "sport",
      "khel",
      "khel club",
      "cricket",
      "football",
      "kabaddi",
      "tournament",
      "match",
      "खेल",
      "खेल क्लब",
      "क्रिकेट",
      "फुटबॉल",
      "कबड्डी",
      "टूर्नामेंट",
      "मैच",
    ],
  },
  {
    id: "page-gallery",
    path: "/gallery",
    titleHi: "फोटो गैलरी (Village Gallery)",
    titleEn: "Photo Gallery",
    descriptionHi: "गाँव के पर्व, मंदिर, कार्यक्रम और प्राकृतिक सौंदर्य की तस्वीरें",
    descriptionEn: "Photos of Nohar village festivals, temple, events & nature",
    badge: "पेज • गैलरी",
    keywords: [
      "gallery",
      "photo",
      "photos",
      "picture",
      "pictures",
      "image",
      "images",
      "tasveer",
      "फोटो",
      "गैलरी",
      "तस्वीर",
      "तस्वीरें",
      "चित्र",
    ],
  },
  {
    id: "page-videos",
    path: "/videos",
    titleHi: "वीडियो एवं झांकी दर्शन (Videos)",
    titleEn: "Village Video Gallery",
    descriptionHi: "सांस्कृतिक कार्यक्रम, रामनवमी शोभायात्रा, आरती और खेल मैच के वीडियो",
    descriptionEn: "Cultural programs, Ramnavami procession, aarti & sports videos",
    badge: "पेज • वीडियो",
    keywords: [
      "video",
      "videos",
      "jhanki",
      "clip",
      "watch",
      "वीडियो",
      "झांकी",
      "क्लिप",
    ],
  },
  {
    id: "page-donation",
    path: "/donation",
    titleHi: "दान एवं सहयोग (Donation & UPI)",
    titleEn: "Donation & Village Support",
    descriptionHi: "गाँव के विकास और आयोजनों के लिए UPI, QR कोड व दानदाताओं की सूची",
    descriptionEn: "Support Nohar village development via UPI/QR and view recent donors",
    badge: "पेज • दान",
    keywords: [
      "donation",
      "donate",
      "daan",
      "sahyog",
      "chanda",
      "upi",
      "qr",
      "payment",
      "support",
      "दान",
      "सहयोग",
      "चंदा",
      "यूपीआई",
    ],
  },
  {
    id: "page-contact",
    path: "/contact",
    titleHi: "शिकायत दर्ज करें एवं संपर्क (Complaints & Contact)",
    titleEn: "Complaints, Problems & Contact Us",
    descriptionHi: "सड़क, नाली, बिजली, पानी संबंधी शिकायत दर्ज करें या मंच से संपर्क करें",
    descriptionEn: "Submit village complaints (road, water, electricity, drainage), feedback & contact info",
    badge: "पेज • शिकायत / संपर्क",
    keywords: [
      "contact",
      "complaint",
      "complaints",
      "shikayat",
      "sikayat",
      "samasya",
      "problem",
      "issue",
      "grievance",
      "feedback",
      "suggestion",
      "sujhav",
      "helpline",
      "phone",
      "email",
      "road",
      "sadak",
      "nali",
      "drainage",
      "bijli",
      "electricity",
      "water",
      "pani",
      "street light",
      "शिकायत",
      "समस्या",
      "संपर्क",
      "सड़क",
      "नाली",
      "बिजली",
      "पानी",
      "सुझाव",
      "मदद",
    ],
  },
  {
    id: "section-doctors",
    path: "/#home-doctors",
    titleHi: "डॉक्टर एवं अस्पताल डायरेक्टरी (Doctors Directory)",
    titleEn: "Doctors & Hospitals Directory",
    descriptionHi: "मधेपुरा, सहरसा, पूर्णिया व भागलपुर के विशेषज्ञ डॉक्टर और अस्पताल",
    descriptionEn: "Nearby doctors and hospitals in Madhepura, Saharsa, Purnia & Bhagalpur",
    badge: "सेक्शन • स्वास्थ्य",
    keywords: [
      "doctor",
      "doctors",
      "hospital",
      "clinic",
      "health",
      "medical",
      "madhepura",
      "saharsa",
      "purnia",
      "डॉक्टर",
      "अस्पताल",
      "चिकित्सक",
      "स्वास्थ्य",
      "मधेपुरा",
    ],
  },
  {
    id: "section-heritage",
    path: "/#home-heritage",
    titleHi: "गाँव की धरोहर (Village Heritage)",
    titleEn: "Village Heritage",
    descriptionHi: "ऐतिहासिक बरगद वृक्ष, मंदिर एवं नोहर की सांस्कृतिक विरासत",
    descriptionEn: "Historic banyan tree, temples & cultural landmarks of Nohar",
    badge: "सेक्शन • धरोहर",
    keywords: [
      "heritage",
      "dharohar",
      "virasat",
      "banyan",
      "bargad",
      "mandir",
      "temple",
      "history",
      "धरोहर",
      "विरासत",
      "बरगद",
      "मंदिर",
      "इतिहास",
    ],
  },
  {
    id: "section-map",
    path: "/#home-map",
    titleHi: "गाँव का नक्शा एवं पता (Village Map)",
    titleEn: "Village Map & Location",
    descriptionHi: "ग्राम नोहर, ग्वालपाड़ा, मधेपुरा की लोकेशन और गूगल मैप",
    descriptionEn: "Location map of Nohar, Gwalpara, Madhepura, Bihar",
    badge: "सेक्शन • नक्शा",
    keywords: ["map", "location", "address", "naksha", "pata", "नक्शा", "लोकेशन", "पता"],
  },
  {
    id: "page-privacy",
    path: "/privacy-policy",
    titleHi: "गोपनीयता नीति (Privacy Policy)",
    titleEn: "Privacy Policy",
    descriptionHi: "वेबसाइट की गोपनीयता और डेटा सुरक्षा नीति",
    descriptionEn: "Website privacy and data handling policy",
    badge: "पेज • नीति",
    keywords: ["privacy", "policy", "गोपनीयता", "नीति"],
  },
  {
    id: "page-terms",
    path: "/terms-conditions",
    titleHi: "नियम एवं शर्तें (Terms & Conditions)",
    titleEn: "Terms & Conditions",
    descriptionHi: "वेबसाइट के उपयोग के नियम एवं शर्तें",
    descriptionEn: "Terms and conditions of use",
    badge: "पेज • नियम",
    keywords: ["terms", "conditions", "rules", "नियम", "शर्तें"],
  },
];

export const ADMIN_PAGE_TARGETS: VoicePageTarget[] = [
  {
    id: "admin-dashboard",
    path: "/admin/dashboard",
    titleHi: "एडमिन डैशबोर्ड (Admin Dashboard)",
    titleEn: "Admin Overview Dashboard",
    descriptionHi: "प्रशासनिक नियंत्रण कक्ष",
    descriptionEn: "Admin control panel overview",
    badge: "एडमिन • Dashboard",
    keywords: ["admin", "dashboard", "panel", "overview", "एडमिन", "डैशबोर्ड"],
  },
  {
    id: "admin-blogs",
    path: "/admin/blogs",
    titleHi: "ब्लॉग प्रबंधन (Manage Blogs)",
    titleEn: "Manage Blogs",
    descriptionHi: "नया ब्लॉग या समाचार जोड़ें",
    descriptionEn: "Create and edit community posts",
    badge: "एडमिन • Blogs",
    keywords: ["manage blogs", "add post", "admin blogs", "ब्लॉग जोड़ें"],
  },
  {
    id: "admin-members",
    path: "/admin/members",
    titleHi: "सदस्य प्रबंधन (Manage Members)",
    titleEn: "Manage Members",
    descriptionHi: "सदस्यों की सूची अपडेट करें",
    descriptionEn: "Manage committee members",
    badge: "एडमिन • Members",
    keywords: ["manage members", "add member", "admin members"],
  },
];

/**
 * Detects browser-level page actions like scrolling or going back.
 */
export function detectVoiceAction(parsed: ParsedVoiceQuery): VoiceAction | null {
  const norm = parsed.normalized;
  const phon = phoneticFold(norm);

  if (
    /\b(scrol up|scroll up|go to top|top of page|upar jao|sabse upar)\b/.test(phon) ||
    norm.includes("सबसे ऊपर") ||
    norm.includes("ऊपर जाओ")
  ) {
    return { type: "scroll_top", labelHi: "पेज के सबसे ऊपर जा रहे हैं", labelEn: "Scrolling to top" };
  }

  if (
    /\b(scrol down|scroll down|go to botom|go to bottom|botom of page|niche jao|sabse niche)\b/.test(phon) ||
    norm.includes("सबसे नीचे") ||
    norm.includes("नीचे जाओ")
  ) {
    return { type: "scroll_bottom", labelHi: "पेज के सबसे नीचे जा रहे हैं", labelEn: "Scrolling to bottom" };
  }

  if (
    /\b(go back|previous page|piche jao|vapas jao|wapas jao|back jao)\b/.test(phon) ||
    norm === "back" ||
    norm.includes("वापस जाओ") ||
    norm.includes("पीछे जाओ")
  ) {
    return { type: "go_back", labelHi: "पिछले पेज पर वापस जा रहे हैं", labelEn: "Going back to previous page" };
  }

  return null;
}

/**
 * Maps complaint keywords to a Contact page ?category= hint so /contact opens pre-selected.
 */
export function detectComplaintCategoryHint(parsed: ParsedVoiceQuery): string | null {
  const phon = phoneticFold(parsed.normalized);
  if (/\b(sadak|road|nali|drainage|safai|kachra)\b/.test(phon)) return "road";
  if (/\b(bijli|bijali|electricity|light|lait|pani|water|nal|chapakal)\b/.test(phon)) return "electricity";
  if (/\b(ramnavami|ramnavmi|festival|tyohar|puja|event)\b/.test(phon)) return "festivals";
  if (/\b(sport|sports|kel|cricket|kriket)\b/.test(phon)) return "sports";
  if (/\b(donation|dan|sahyog|chanda)\b/.test(phon)) return "donation";
  if (/\b(complaint|complaints|sikayat|samasya|problem|isue|grievance|paresani|dikat)\b/.test(phon)) return "other";
  return null;
}

/**
 * Detects whether the user is asking to browse a whole category (e.g. "show village news",
 * "members dikhao", "events batao", "complaints दिखाओ") even without a narrow search term.
 */
export function detectBroadCategoryIntent(parsed: ParsedVoiceQuery): VoiceResultKind | null {
  const tokens = parsed.phoneticTokens;
  if (tokens.length === 0 || tokens.length > 4) return null;

  const joined = tokens.join(" ");
  if (/\b(news|samachar|kabar|post|posts|blog|blogs|taja)\b/.test(joined)) return "blog";
  if (/\b(event|events|karyakram|ayojan|program)\b/.test(joined)) return "event";
  if (/\b(member|members|sadasya|sadasy|sadasyo|team|samiti)\b/.test(joined)) return "member";
  if (/\b(complaint|complaints|sikayat|samasya|problem|problems|isue|grievance)\b/.test(joined)) return "complaint";
  if (/\b(sport|sports|kel|kriket|cricket|futbal|kabadi|turnament|tournament)\b/.test(joined)) return "sport";
  if (/\b(galeri|gallery|foto|photo|photos|tasvir|pik|picture)\b/.test(joined)) return "gallery";
  if (/\b(vidio|video|videos|janki)\b/.test(joined)) return "video";
  if (/\b(udyog|gramudyog|seva|service|services|mistri|karigar)\b/.test(joined)) return "service";
  if (/\b(leka|joka|hisab|akount|account|audit|riport|report|pdf)\b/.test(joined)) return "lekha_record";
  if (/\b(dan|donation|donat|sahyog|chanda)\b/.test(joined)) return "donation";
  if (/\b(darohar|heritage|virasat)\b/.test(joined)) return "heritage";

  return null;
}
