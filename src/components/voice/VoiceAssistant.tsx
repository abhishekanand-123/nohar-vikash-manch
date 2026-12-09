import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Calendar,
  Camera,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Heart,
  Landmark,
  Loader2,
  MessageSquareWarning,
  Mic,
  MicOff,
  Navigation,
  Search,
  Sparkles,
  Trophy,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { speakVoiceReply, stopVoiceReply, useVoiceRecognition } from "@/hooks/useVoiceRecognition";
import { executeVoiceQuery } from "@/lib/voiceAssistant/supabaseSearch";
import { VoiceLangMode, VoiceQueryResponse, VoiceResultKind, VoiceSearchResult } from "@/lib/voiceAssistant/types";

const QUICK_COMMANDS = [
  { label: "रामनवमी खोलो", query: "रामनवमी खोलो" },
  { label: "ताज़ा खबरें / पोस्ट", query: "गाँव की खबरें दिखाओ" },
  { label: "Events / कार्यक्रम", query: "गाँव के कार्यक्रम दिखाओ" },
  { label: "सदस्य (Members)", query: "गाँव के सदस्य दिखाओ" },
  { label: "शिकायत / समस्या", query: "शिकायत दर्ज करनी है" },
  { label: "खेल क्लब", query: "खेल क्लब खोलो" },
  { label: "ग्राम उद्योग", query: "ग्राम उद्योग सेवा" },
  { label: "लेखा-जोखा", query: "लेखा जोखा रिपोर्ट" },
];

function getResultIcon(kind: VoiceResultKind) {
  switch (kind) {
    case "blog":
      return FileText;
    case "event":
      return Calendar;
    case "member":
      return Users;
    case "service":
      return Wrench;
    case "sport":
      return Trophy;
    case "gallery":
      return Camera;
    case "video":
      return Video;
    case "heritage":
      return Landmark;
    case "lekha_record":
    case "lekha_event":
      return FileSpreadsheet;
    case "donation":
      return Heart;
    case "complaint":
      return MessageSquareWarning;
    case "page":
    default:
      return Navigation;
  }
}

function getDefaultLang(): VoiceLangMode {
  if (typeof window === "undefined") return "hi-IN";
  const saved = localStorage.getItem("nvm_voice_lang");
  if (saved === "en-IN" || saved === "hi-IN") return saved;
  const siteLang = localStorage.getItem("user_selected_lang");
  return siteLang === "en" ? "en-IN" : "hi-IN";
}

export default function VoiceAssistant() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, isEditor } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [lang, setLang] = useState<VoiceLangMode>(getDefaultLang);
  const [autoNavigate, setAutoNavigate] = useState(true);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [inputText, setInputText] = useState("");
  const [searching, setSearching] = useState(false);
  const [response, setResponse] = useState<VoiceQueryResponse | null>(null);
  const [pendingNavTarget, setPendingNavTarget] = useState<VoiceSearchResult | null>(null);
  const [logoSrc, setLogoSrc] = useState("/pwa-64x64.png");

  const navTimerRef = useRef<number | null>(null);

  const clearPendingNavigation = useCallback(() => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    setPendingNavTarget(null);
  }, []);

  const navigateToResult = useCallback(
    (item: VoiceSearchResult) => {
      clearPendingNavigation();
      stopVoiceReply();
      const targetUrl = item.url;
      setIsOpen(false);
      navigate(targetUrl);
    },
    [clearPendingNavigation, navigate]
  );

  const runQuery = useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) return;

      clearPendingNavigation();
      setInputText(trimmed);
      setSearching(true);

      try {
        const res = await executeVoiceQuery(trimmed, {
          isAuthenticated: Boolean(user),
          isAdminOrEditor: Boolean(isAdmin || isEditor),
        });
        setResponse(res);

        // Handle immediate browser actions (scroll top/bottom, go back)
        if (res.intent === "action" && res.action) {
          if (ttsEnabled) {
            speakVoiceReply(lang === "en-IN" ? res.replyEn : res.replyHi, lang);
          }
          if (res.action.type === "scroll_top") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else if (res.action.type === "scroll_bottom") {
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
          } else if (res.action.type === "go_back") {
            navigate(-1);
          }
          return;
        }

        if (ttsEnabled) {
          speakVoiceReply(lang === "en-IN" ? res.replyEn : res.replyHi, lang);
        }

        if (autoNavigate && res.autoNavigateTo) {
          const target = res.autoNavigateTo;
          // If already on the exact same route without query/hash difference, just highlight
          const currentFull = `${location.pathname}${location.search}${location.hash}`;
          if (currentFull !== target.url) {
            setPendingNavTarget(target);
            navTimerRef.current = window.setTimeout(() => {
              navigateToResult(target);
            }, 1400);
          }
        }
      } finally {
        setSearching(false);
      }
    },
    [
      autoNavigate,
      clearPendingNavigation,
      isAdmin,
      isEditor,
      lang,
      location.hash,
      location.pathname,
      location.search,
      navigate,
      navigateToResult,
      ttsEnabled,
      user,
    ]
  );

  const handleFinalSpeech = useCallback(
    (spoken: string) => {
      void runQuery(spoken);
    },
    [runQuery]
  );

  const {
    isSupported,
    isListening,
    interimTranscript,
    error,
    setError,
    startListening,
    stopListening,
  } = useVoiceRecognition({
    lang,
    onFinalTranscript: handleFinalSpeech,
  });

  useEffect(() => {
    if (interimTranscript) {
      setInputText(interimTranscript);
    }
  }, [interimTranscript]);

  useEffect(() => {
    return () => {
      clearPendingNavigation();
      stopVoiceReply();
    };
  }, [clearPendingNavigation]);

  const handleLanguageChange = (nextLang: VoiceLangMode) => {
    setLang(nextLang);
    localStorage.setItem("nvm_voice_lang", nextLang);
    if (isListening) {
      stopListening();
    }
  };

  const handleFloatingButtonClick = () => {
    if (!isOpen) {
      setIsOpen(true);
      setError(null);
      if (isSupported) {
        startListening();
      }
    } else if (isListening) {
      stopListening();
    } else {
      setIsOpen(false);
      clearPendingNavigation();
      stopVoiceReply();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening) stopListening();
    void runQuery(inputText);
  };

  return (
    <>
      {/* Floating Microphone Button with Small Site Logo — Accessible on Every Page */}
      <div className="fixed bottom-24 right-2.5 sm:bottom-32 sm:right-6 z-50 flex flex-col items-end gap-2 pointer-events-none">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.95 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="pointer-events-auto fixed bottom-40 left-3 right-3 sm:static sm:w-[410px] max-h-[72dvh] flex flex-col bg-card/95 backdrop-blur-xl border border-primary/25 shadow-2xl rounded-2xl overflow-hidden text-card-foreground"
              role="dialog"
              aria-label="Nohar Voice Navigation Assistant"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-primary/15 via-primary/5 to-accent/15 border-b border-border/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-primary/40 bg-white shrink-0 shadow-sm">
                    <img
                      src={logoSrc}
                      onError={() => setLogoSrc("/pwa-icon.svg")}
                      alt="Nohar Vikash Manch Logo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display font-bold text-sm text-foreground truncate">
                        नोहर वॉइस असिस्टेंट
                      </h3>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
                        <Sparkles className="w-2.5 h-2.5" /> Free AI
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      Hindi • English • Hinglish बोलकर खोजें
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (ttsEnabled) stopVoiceReply();
                      setTtsEnabled((v) => !v);
                    }}
                    title={ttsEnabled ? "आवाज़ बंद करें (Mute reply)" : "आवाज़ चालू करें (Enable voice reply)"}
                    className={`p-1.5 rounded-lg transition-colors ${
                      ttsEnabled
                        ? "text-primary bg-primary/10 hover:bg-primary/20"
                        : "text-muted-foreground hover:bg-secondary"
                    }`}
                  >
                    {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopListening();
                      clearPendingNavigation();
                      stopVoiceReply();
                      setIsOpen(false);
                    }}
                    aria-label="Close voice assistant"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Controls: Language + Auto-Navigate */}
              <div className="flex items-center justify-between gap-2 px-4 py-2 bg-secondary/40 border-b border-border/50 text-xs">
                <div className="flex items-center gap-1 bg-card rounded-full p-0.5 border border-border">
                  <button
                    type="button"
                    onClick={() => handleLanguageChange("hi-IN")}
                    className={`px-2.5 py-1 rounded-full font-semibold transition-all ${
                      lang === "hi-IN"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    हिन्दी / Hinglish
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange("en-IN")}
                    className={`px-2.5 py-1 rounded-full font-semibold transition-all ${
                      lang === "en-IN"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    English
                  </button>
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] font-medium text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={autoNavigate}
                    onChange={(e) => {
                      setAutoNavigate(e.target.checked);
                      if (!e.target.checked) clearPendingNavigation();
                    }}
                    className="accent-primary rounded w-3.5 h-3.5"
                  />
                  <span>Auto Open</span>
                </label>
              </div>

              {/* Listening & Text Search Input Area */}
              <div className="p-3.5 space-y-3 border-b border-border/50">
                <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (isListening ? stopListening() : startListening())}
                    disabled={!isSupported}
                    aria-label={isListening ? "Stop listening" : "Start listening"}
                    className={`relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all shadow-sm ${
                      isListening
                        ? "bg-destructive text-destructive-foreground scale-105"
                        : "bg-primary text-primary-foreground hover:bg-primary/90"
                    } disabled:opacity-50`}
                  >
                    {isListening && (
                      <span className="absolute inset-0 rounded-full bg-destructive/40 animate-ping" />
                    )}
                    {isListening ? <MicOff className="w-4 h-4 relative z-10" /> : <Mic className="w-4 h-4 relative z-10" />}
                  </button>

                  <div className="relative flex-1 min-w-0">
                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder={
                        isListening
                          ? "सुन रहे हैं... बोलिए (Listening...)"
                          : "बोलें या लिखें: रामनवमी, सदस्य, शिकायत..."
                      }
                      className="w-full pl-3 pr-9 py-2 text-xs sm:text-sm rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
                    />
                    <button
                      type="submit"
                      aria-label="Search"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-primary hover:bg-primary/10 transition-colors"
                    >
                      {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    </button>
                  </div>
                </form>

                {/* Live Listening Status */}
                {isListening && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-medium">
                    <span className="flex gap-0.5 items-end h-3">
                      <span className="w-1 bg-primary rounded-full animate-pulse h-2" />
                      <span className="w-1 bg-accent rounded-full animate-pulse h-3" />
                      <span className="w-1 bg-primary rounded-full animate-pulse h-1.5" />
                    </span>
                    <span className="truncate">
                      {interimTranscript
                        ? `"${interimTranscript}"`
                        : "बोलें — जैसे \"रामनवमी खोलो\" या \"खेल क्लब दिखाओ\""}
                    </span>
                  </div>
                )}

                {error && (
                  <div className="px-3 py-2 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs leading-relaxed">
                    {error}
                  </div>
                )}

                {/* Pending Auto-Navigation Bar */}
                {pendingNavTarget && (
                  <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-primary flex items-center gap-1">
                        <Navigation className="w-3 h-3 shrink-0" />
                        <span className="truncate">खुल रहा है: {pendingNavTarget.title}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={clearPendingNavigation}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-card border border-border text-muted-foreground hover:text-foreground"
                      >
                        रुकें
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToResult(pendingNavTarget)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1"
                      >
                        <span>जाएँ</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Scrollable Results or Quick Suggestions */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                {response ? (
                  <>
                    <div className="px-3 py-2 rounded-xl bg-secondary/60 text-xs font-medium text-foreground flex items-center justify-between gap-2">
                      <span>{lang === "en-IN" ? response.replyEn : response.replyHi}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setResponse(null);
                          setInputText("");
                          clearPendingNavigation();
                        }}
                        className="text-[11px] text-primary font-semibold hover:underline shrink-0"
                      >
                        Clear
                      </button>
                    </div>

                    {response.results.length > 0 ? (
                      <div className="space-y-2">
                        {response.results.map((item) => {
                          const Icon = getResultIcon(item.kind);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => navigateToResult(item)}
                              className="w-full text-left p-2.5 rounded-xl bg-background/80 hover:bg-primary/5 border border-border/80 hover:border-primary/40 transition-all flex items-start gap-2.5 group"
                            >
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.title}
                                  className="w-11 h-11 rounded-lg object-cover shrink-0 border border-border"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                  <Icon className="w-4 h-4" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent/15 text-accent truncate">
                                    {item.badge}
                                  </span>
                                  <ExternalLink className="w-3 h-3 text-muted-foreground group-hover:text-primary shrink-0" />
                                </div>
                                <h4 className="text-xs sm:text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1 mt-1">
                                  {item.title}
                                </h4>
                                {item.subtitle && (
                                  <p className="text-[11px] text-muted-foreground line-clamp-1">{item.subtitle}</p>
                                )}
                                {item.snippet && (
                                  <p className="text-[11px] text-muted-foreground/80 line-clamp-2 mt-0.5">
                                    {item.snippet}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-4 space-y-2">
                        <Building2 className="w-8 h-8 text-muted-foreground/50 mx-auto" />
                        <p className="text-xs text-muted-foreground">
                          नीचे दिए गए त्वरित कमांड आज़माएँ:
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      बोलकर आज़माएँ (Try Voice Commands)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_COMMANDS.map((cmd) => (
                        <button
                          key={cmd.query}
                          type="button"
                          onClick={() => void runQuery(cmd.query)}
                          className="px-2.5 py-1.5 rounded-full text-xs font-medium bg-secondary/80 hover:bg-primary hover:text-primary-foreground text-foreground border border-border/70 transition-colors"
                        >
                          🎙️ {cmd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Microphone Trigger Button with Embedded Small Site Logo */}
        <div className="pointer-events-auto relative group flex items-center gap-2">
          <span className="hidden md:inline-block opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 transition-all duration-200 px-3 py-1.5 rounded-full bg-card/95 border border-border shadow-md text-xs font-semibold text-foreground whitespace-nowrap pointer-events-none">
            {isListening ? "सुन रहे हैं..." : "बोलकर खोजें (Voice AI)"}
          </span>

          <motion.button
            type="button"
            onClick={handleFloatingButtonClick}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            aria-label={isOpen ? "Toggle Voice Assistant" : "Open Voice Navigation Assistant"}
            title="बोलकर वेबसाइट चलाएँ (Voice Navigation Assistant)"
            className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-xl flex items-center justify-center ring-2 ring-background transition-all ${
              isListening
                ? "bg-gradient-to-br from-destructive to-accent text-white"
                : "bg-gradient-to-br from-primary via-emerald-600 to-accent text-white"
            }`}
          >
            {/* Listening pulse rings */}
            {isListening && (
              <>
                <span className="absolute inset-0 rounded-full bg-destructive/40 animate-ping" />
                <span className="absolute -inset-1.5 rounded-full border-2 border-accent/60 animate-pulse" />
              </>
            )}

            {/* Main Microphone Icon */}
            {isListening ? (
              <MicOff className="w-5 h-5 sm:w-6 sm:h-6 relative z-10 drop-shadow" />
            ) : (
              <Mic className="w-5 h-5 sm:w-6 sm:h-6 relative z-10 drop-shadow" />
            )}

            {/* Small Site Logo Badge on Microphone Button */}
            <span className="absolute -top-1 -left-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full overflow-hidden bg-white ring-2 ring-background shadow-md z-20 flex items-center justify-center">
              <img
                src={logoSrc}
                onError={() => setLogoSrc("/pwa-icon.svg")}
                alt="Nohar Vikash Manch"
                className="w-full h-full object-cover"
              />
            </span>
          </motion.button>
        </div>
      </div>
    </>
  );
}
