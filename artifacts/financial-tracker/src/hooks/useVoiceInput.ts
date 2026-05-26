import { useState, useRef, useCallback } from "react";

type VoiceStatus = "idle" | "listening" | "processing" | "error";

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onAutoSubmit?: (text: string) => void;
  language?: string;
}

interface UseVoiceInputReturn {
  status: VoiceStatus;
  interimText: string;
  isSupported: boolean;
  startListening: (mode: "edit" | "auto") => void;
  stopListening: () => void;
  errorMessage: string;
}

export function useVoiceInput({
  onTranscript,
  onAutoSubmit,
  language = "id-ID",
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [interimText, setInterimText] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const modeRef = useRef<"edit" | "auto">("edit");

  const SpeechRecognitionAPI =
    typeof window !== "undefined"
      ? window.SpeechRecognition ?? (window as any).webkitSpeechRecognition
      : null;

  const isSupported = !!SpeechRecognitionAPI;

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setStatus("idle");
    setInterimText("");
  }, []);

  const startListening = useCallback(
    (mode: "edit" | "auto") => {
      if (!SpeechRecognitionAPI) {
        setStatus("error");
        setErrorMessage(
          "Browser Anda tidak mendukung fitur suara. Gunakan Chrome atau Edge.",
        );
        return;
      }

      if (status === "listening") {
        stopListening();
        return;
      }

      modeRef.current = mode;
      setErrorMessage("");
      setInterimText("");

      const recognition = new SpeechRecognitionAPI();
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setStatus("listening");
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = "";
        let final = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            final += result[0].transcript;
          } else {
            interim += result[0].transcript;
          }
        }

        if (interim) setInterimText(interim);

        if (final) {
          setInterimText("");
          onTranscript(final.trim());

          if (modeRef.current === "auto" && onAutoSubmit) {
            setStatus("processing");
            onAutoSubmit(final.trim());
          }
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        const msg =
          event.error === "not-allowed"
            ? "Izin mikrofon ditolak. Izinkan akses mikrofon di browser Anda."
            : event.error === "no-speech"
              ? "Tidak ada suara terdeteksi. Coba lagi."
              : "Gagal merekam suara. Coba lagi.";
        setErrorMessage(msg);
        setStatus("error");
        setInterimText("");
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        if (status !== "processing") setStatus("idle");
        setInterimText("");
        recognitionRef.current = null;
      };

      recognition.start();
    },
    [SpeechRecognitionAPI, language, onAutoSubmit, onTranscript, status, stopListening],
  );

  return {
    status,
    interimText,
    isSupported,
    startListening,
    stopListening,
    errorMessage,
  };
}
