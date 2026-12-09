import { useCallback, useEffect, useRef, useState } from "react";
import { VoiceLangMode } from "@/lib/voiceAssistant/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface UseVoiceRecognitionOptions {
  lang: VoiceLangMode;
  onFinalTranscript?: (transcript: string) => void;
}

export function useVoiceRecognition({ lang, onFinalTranscript }: UseVoiceRecognitionOptions) {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  const finalDeliveredRef = useRef(false);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore if already stopped
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("आपका ब्राउज़र वॉइस पहचान सपोर्ट नहीं करता। कृपया नीचे लिखकर खोजें (Chrome/Edge उपयोग करें)।");
      return;
    }

    // Abort previous instance if active
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    setError(null);
    setInterimTranscript("");
    finalDeliveredRef.current = false;

    try {
      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      let latestText = "";

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = "";
        let finalStr = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) {
            finalStr += text;
          } else {
            interim += text;
          }
        }

        if (interim) {
          latestText = interim.trim();
          setInterimTranscript(latestText);
        }

        if (finalStr.trim()) {
          const cleanedFinal = finalStr.trim();
          latestText = cleanedFinal;
          setTranscript(cleanedFinal);
          setInterimTranscript("");
          finalDeliveredRef.current = true;
          onFinalRef.current?.(cleanedFinal);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        switch (event.error) {
          case "not-allowed":
          case "service-not-allowed":
            setError("माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में Mic Allow करें या नीचे टाइप करें।");
            break;
          case "no-speech":
            setError("कोई आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें या नीचे लिखकर खोजें।");
            break;
          case "audio-capture":
            setError("माइक्रोफ़ोन उपलब्ध नहीं है। कृपया डिवाइस चेक करें या नीचे टाइप करें।");
            break;
          case "network":
            setError("वॉइस पहचान के लिए इंटरनेट कनेक्शन आवश्यक है।");
            break;
          case "aborted":
            break;
          default:
            setError("वॉइस सुनने में समस्या आई। कृपया पुनः प्रयास करें।");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        // Some mobile browsers emit interim only before ending
        if (!finalDeliveredRef.current && latestText.trim()) {
          const fallback = latestText.trim();
          setTranscript(fallback);
          setInterimTranscript("");
          finalDeliveredRef.current = true;
          onFinalRef.current?.(fallback);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setError("माइक्रोफ़ोन शुरू नहीं हो सका। कृपया टाइप करके खोजें।");
    }
  }, [lang]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    interimTranscript,
    error,
    setError,
    setTranscript,
    startListening,
    stopListening,
  };
}

/**
 * Optional free browser Text-to-Speech helper.
 */
export function speakVoiceReply(text: string, lang: VoiceLangMode) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 1.02;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang.split("-")[0]));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis errors silently
  }
}

export function stopVoiceReply() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
