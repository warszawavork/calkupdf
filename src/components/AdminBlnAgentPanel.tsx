"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  Copy,
  Download,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Paperclip,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const STORAGE_KEY_CHATS = "calcupdf_bln_agent_chats_v2";
const SHARED_API_KEYS_STORAGE = "calcupdf_bln_flow_api_keys_v1";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  userImagePreview?: string;
  engine?: string;
  visionUsed?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface AdminBlnAgentPanelProps {
  getAuthToken: () => Promise<string | null>;
  standalone?: boolean;
  userEmail?: string;
}

type AgentMode = "coding" | "architecture" | "audit" | "strategy";

const makeId = () => `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
const makeSeed = () => Math.floor(Math.random() * 999999);

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function saveSessionsToStorage(sessions: ChatSession[]) {
  const trimmed = sessions.slice(0, 20);
  // Keep only the 2 most recent screenshot previews per chat so localStorage (5 MB) never overflows
  const compact = trimmed.map((session) => {
    let previewCount = 0;
    const reversed = [...session.messages].reverse().map((m) => {
      if (m.userImagePreview) {
        previewCount += 1;
        if (previewCount > 2) {
          const rest = { ...m };
          delete rest.userImagePreview;
          return rest;
        }
      }
      return m;
    });
    return { ...session, messages: reversed.reverse() };
  });

  try {
    localStorage.setItem(STORAGE_KEY_CHATS, JSON.stringify(compact));
  } catch {
    // Fallback on QuotaExceededError: strip all base64 previews so text history is always saved
    try {
      const textOnly = compact.map((s) => ({
        ...s,
        messages: s.messages.map((m) => {
          const rest = { ...m };
          delete rest.userImagePreview;
          return rest;
        }),
      }));
      localStorage.setItem(STORAGE_KEY_CHATS, JSON.stringify(textOnly));
    } catch {
      /* ignore if storage is completely unavailable */
    }
  }
}

export function AdminBlnAgentPanel({
  getAuthToken,
  standalone = false,
  userEmail,
}: AdminBlnAgentPanelProps) {
  // Multi-chat sessions (ChatGPT-style sidebar history)
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Composer & Modes
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<AgentMode>("strategy");
  const [imageGenMode, setImageGenMode] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Photo / File Attachment
  const [attachedPhoto, setAttachedPhoto] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Live Camera or Screen Share (Video Chat Mode)
  const [videoMode, setVideoMode] = useState<"off" | "camera" | "screen">("off");
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Shared API Keys (synced with BLN FLOW)
  const [githubKey, setGithubKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [testingKey, setTestingKey] = useState<"github" | "gemini" | "groq" | null>(null);
  const [keyStatus, setKeyStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Embedded AI Browser Pane
  const [browserOpen, setBrowserOpen] = useState(false);
  const [browserUrl, setBrowserUrl] = useState("https://calcupdf.com");
  const [browserLoading, setBrowserLoading] = useState(false);
  const [browserPage, setBrowserPage] = useState<{ url: string; title: string; text: string } | null>(null);

  // PWA Install
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installHint, setInstallHint] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const messages = activeSession?.messages ?? [];

  // Hydrate sessions & keys
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_CHATS);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatSession[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSessions(parsed);
            setActiveSessionId(parsed[0].id);
          }
        }
        const rawKeys = localStorage.getItem(SHARED_API_KEYS_STORAGE);
        if (rawKeys) {
          const pk = JSON.parse(rawKeys) as { github?: string; gemini?: string; groq?: string };
          if (typeof pk.github === "string") setGithubKey(pk.github);
          if (typeof pk.gemini === "string") setGeminiKey(pk.gemini);
          if (typeof pk.groq === "string") setGroqKey(pk.groq);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const persistSessions = (next: ChatSession[]) => {
    const trimmed = next.slice(0, 20);
    setSessions(trimmed);
    saveSessionsToStorage(trimmed);
  };

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, busy]);

  // Reliably bind active MediaStream whenever the preview <video> mounts
  useEffect(() => {
    const videoEl = videoRef.current;
    const stream = streamRef.current;
    if (videoMode !== "off" && videoEl && stream) {
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
      }
      void videoEl.play().catch(() => {
        /* autoplay policy fallback - video element is muted+playsInline */
      });
    }
  }, [videoMode]);

  useEffect(() => {
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach((tr) => tr.stop());
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const saveSharedKeys = (nextGithub: string, nextGemini: string, nextGroq: string) => {
    setGithubKey(nextGithub);
    setGeminiKey(nextGemini);
    setGroqKey(nextGroq);
    try {
      localStorage.setItem(
        SHARED_API_KEYS_STORAGE,
        JSON.stringify({
          github: nextGithub.trim(),
          gemini: nextGemini.trim(),
          groq: nextGroq.trim(),
        })
      );
    } catch {
      /* ignore */
    }
  };

  const testSharedKey = async (provider: "github" | "gemini" | "groq") => {
    const val = (
      provider === "github" ? githubKey : provider === "gemini" ? geminiKey : groqKey
    ).trim();
    if (!val) {
      setKeyStatus({ ok: false, msg: `Wklej najpierw klucz ${provider.toUpperCase()}.` });
      return;
    }
    setTestingKey(provider);
    setKeyStatus(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setKeyStatus({ ok: false, msg: "Brak aktywnej sesji. Zaloguj się ponownie." });
        return;
      }
      const res = await fetch("/api/admin/bln-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "test_key", provider, apiKey: val }),
      });
      const data = await parseJsonSafe<{ ok?: boolean; message?: string; error?: string }>(res);
      if (!data) {
        setKeyStatus({ ok: false, msg: `Serwer zwrócił nieprawidłową odpowiedź (HTTP ${res.status}).` });
        return;
      }
      setKeyStatus({
        ok: Boolean(res.ok && data.ok),
        msg: data.message || data.error || (res.ok ? "Klucz działa poprawnie!" : "Błąd testu klucza."),
      });
    } catch (err) {
      setKeyStatus({ ok: false, msg: err instanceof Error ? err.message : "Błąd sieci." });
    } finally {
      setTestingKey(null);
    }
  };

  const speakPolish = (text: string) => {
    if (!voiceReplyEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*#`_]/g, "").slice(0, 600);
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "pl-PL";
      utter.rate = 1.04;
      window.speechSynthesis.speak(utter);
    } catch {
      /* ignore */
    }
  };

  const toggleVoiceMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg("Rozpoznawanie mowy działa w Chrome, Edge i Safari.");
      return;
    }

    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      rec.lang = "pl-PL";
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      rec.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setErrorMsg("Nie udało się uruchomić mikrofonu. Sprawdź uprawnienia przeglądarki.");
    }
  };

  const stopVideo = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setVideoMode("off");
  };

  const startLiveVideo = async (kind: "camera" | "screen") => {
    setErrorMsg(null);
    if (videoMode === kind) {
      stopVideo();
      return;
    }
    stopVideo();

    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setErrorMsg("Twoja przeglądarka nie obsługuje kamery ani udostępniania ekranu.");
      return;
    }

    try {
      const stream =
        kind === "camera"
          ? await navigator.mediaDevices.getUserMedia({
              video: { facingMode: "environment" },
              audio: false,
            })
          : await navigator.mediaDevices.getDisplayMedia({
              video: { frameRate: 5 },
              audio: false,
            });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.addEventListener("ended", () => {
          if (streamRef.current === stream) {
            streamRef.current = null;
            if (videoRef.current) videoRef.current.srcObject = null;
            setVideoMode("off");
          }
        });
      }
      setVideoMode(kind);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "AbortError") return;
      if (name === "NotAllowedError") {
        setErrorMsg(
          kind === "camera"
            ? "Brak dostępu do kamery. Zezwól na dostęp w ustawieniach przeglądarki."
            : "Udostępnianie ekranu zostało anulowane lub zablokowane przez przeglądarkę."
        );
      } else if (name === "NotSupportedError") {
        setErrorMsg(
          kind === "camera"
            ? "Kamera nie jest obsługiwana na tym urządzeniu."
            : "Udostępnianie ekranu nie jest obsługiwane na tym urządzeniu (użyj Chrome/Edge na komputerze)."
        );
      } else if (name === "NotFoundError") {
        setErrorMsg("Nie wykryto podłączonej kamery.");
      } else {
        setErrorMsg(
          err instanceof Error
            ? `Błąd podglądu wideo: ${err.message}`
            : "Nie udało się uruchomić podglądu na żywo."
        );
      }
    }
  };

  const captureLiveFrame = (): { frame: string | null; notReady?: boolean } => {
    if (attachedPhoto) return { frame: attachedPhoto };
    if (videoMode === "off") return { frame: null };
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return { frame: null, notReady: true };
    }
    const maxW = 1024;
    const scale = Math.min(1, maxW / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return { frame: null, notReady: true };
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return { frame: canvas.toDataURL("image/jpeg", 0.72) };
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Wybierz plik graficzny (JPG, PNG, WEBP).");
      if (photoInputRef.current) photoInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) return;
      // Downscale large photos cleanly so Vision requests stay fast under Cloudflare limits
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setAttachedPhoto(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setAttachedPhoto(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => setAttachedPhoto(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const handleNewChat = () => {
    setActiveSessionId("");
    setSidebarOpen(false);
    setErrorMsg(null);
  };

  const handleInstallToDesktop = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setInstallHint("Dodano BLN Agent na ekran główny!");
      return;
    }
    setInstallHint(
      "Otwórz https://calcupdf.com/bln-agent w zwykłym oknie Chrome/Safari (nie Incognito) -> menu ⋮ -> Zainstaluj / Dodaj do ekranu głównego."
    );
  };

  const appendToSession = (sessionId: string, titleSeed: string, newMsgs: ChatMessage[]) => {
    setSessions((prev) => {
      const existing = prev.find((s) => s.id === sessionId);
      const next = existing
        ? prev.map((s) =>
            s.id === sessionId
              ? { ...s, updatedAt: new Date().toISOString(), messages: [...s.messages, ...newMsgs] }
              : s
          )
        : [
            {
              id: sessionId,
              title: titleSeed.slice(0, 42) || "Nowa rozmowa",
              updatedAt: new Date().toISOString(),
              messages: newMsgs,
            },
            ...prev,
          ];
      const trimmed = next.slice(0, 20);
      saveSessionsToStorage(trimmed);
      return trimmed;
    });
    setActiveSessionId(sessionId);
  };

  const handleBrowseUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const target = browserUrl.trim();
    if (!target || browserLoading) return;
    setBrowserLoading(true);
    setErrorMsg(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setErrorMsg("Zaloguj się ponownie.");
        return;
      }
      const res = await fetch("/api/admin/bln-agent/browse", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ url: target }),
      });
      const data = await parseJsonSafe<{
        ok?: boolean;
        url?: string;
        title?: string;
        text?: string;
        error?: string;
      }>(res);
      if (!data) {
        setErrorMsg(`Serwer zwrócił nieprawidłową odpowiedź (HTTP ${res.status}).`);
        return;
      }
      if (!res.ok || !data.ok || !data.url) {
        setErrorMsg(data.error || "Nie udało się otworzyć tej strony.");
        return;
      }
      setBrowserUrl(data.url);
      setBrowserPage({ url: data.url, title: data.title || data.url, text: data.text || "" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd sieci.");
    } finally {
      setBrowserLoading(false);
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const prompt = (customPrompt ?? input).trim();
    if (!prompt || busy) return;

    const captured = captureLiveFrame();
    if (captured.notReady) {
      setErrorMsg("Podgląd ekranu lub kamery jeszcze się ładuje. Poczekaj sekundę i wyślij ponownie.");
      return;
    }

    const frame = captured.frame;
    const currentSid = activeSessionId || makeId();
    const userMsg: ChatMessage = {
      id: makeId(),
      role: "user",
      content: prompt,
      userImagePreview: frame || undefined,
    };

    const prevMsgs = activeSession?.messages ?? [];
    appendToSession(currentSid, prompt, [userMsg]);
    setInput("");
    setErrorMsg(null);

    // 1. Instant Image Generation Mode (ChatGPT DALL-E / Gemini Imagen style)
    if (imageGenMode || /^(wygeneruj obraz|narysuj|stworz obraz|stwórz obraz|generate image)/i.test(prompt)) {
      const seed = makeSeed();
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        prompt
      )}?width=1024&height=1024&seed=${seed}&nologo=true`;
      const imgMsg: ChatMessage = {
        id: makeId(),
        role: "assistant",
        content: `Gotowe! Oto wygenerowany obraz dla: "${prompt}"`,
        imageUrl,
        engine: "image-gen",
      };
      appendToSession(currentSid, prompt, [imgMsg]);
      setImageGenMode(false);
      setAttachedPhoto(null);
      return;
    }

    // 2. Live AI Chat / Vision / Voice
    setBusy(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 45000);
    try {
      const token = await getAuthToken();
      if (!token) {
        setErrorMsg("Zaloguj się ponownie, aby korzystać z BLN Agent.");
        return;
      }
      const res = await fetch("/api/admin/bln-agent", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: "chat",
          mode,
          screenImageBase64: frame,
          attachedFile: browserPage
            ? { name: `STRONA WWW: ${browserPage.url} (${browserPage.title})`, content: browserPage.text }
            : null,
          customKeys: {
            github: githubKey.trim() || undefined,
            gemini: geminiKey.trim() || undefined,
            groq: groqKey.trim() || undefined,
          },
          messages: [...prevMsgs, userMsg].slice(-12).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await parseJsonSafe<{
        ok?: boolean;
        reply?: string;
        engine?: string;
        visionUsed?: boolean;
        error?: string;
      }>(res);
      if (!data) {
        setErrorMsg(`Serwer zwrócił błąd HTTP ${res.status} (nieprawidłowa odpowiedź). Spróbuj ponownie.`);
        return;
      }
      if (!res.ok || !data.ok || !data.reply) {
        setErrorMsg(data.error || `BLN Agent nie odpowiedział (HTTP ${res.status}).`);
        return;
      }
      setAttachedPhoto(null);
      const assistantMsg: ChatMessage = {
        id: makeId(),
        role: "assistant",
        content: data.reply,
        engine: data.engine,
        visionUsed: Boolean(data.visionUsed),
      };
      appendToSession(currentSid, prompt, [assistantMsg]);
      speakPolish(data.reply);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorMsg("Przekroczono czas odpowiedzi (45s). Spróbuj ponownie.");
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Błąd połączenia.");
      }
    } finally {
      window.clearTimeout(timeoutId);
      setBusy(false);
    }
  };

  return (
    <div
      className={`relative flex flex-col bg-[#0E1014] text-zinc-100 ${
        standalone
          ? "h-[100dvh] overflow-hidden"
          : "h-[720px] overflow-hidden rounded-2xl border border-white/[0.08] shadow-2xl"
      }`}
    >
      {/* CHATGPT-STYLE MOBILE & DESKTOP TOP BAR */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#111318] px-3 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-zinc-300 hover:bg-white/[0.08] cursor-pointer"
            aria-label="Menu rozmów"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-bold text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <span>BLN Agent</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBrowserOpen((v) => !v)}
            title="Przeglądarka AI (czytaj strony WWW)"
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition cursor-pointer ${
              browserOpen
                ? "bg-sky-500 text-zinc-950"
                : "text-zinc-300 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Browser</span>
          </button>
          <button
            type="button"
            onClick={() => setVoiceReplyEnabled((v) => !v)}
            title={voiceReplyEnabled ? "Wyłącz głos odpowiedzi" : "Włącz głos odpowiedzi (Lektor)"}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition cursor-pointer ${
              voiceReplyEnabled
                ? "bg-indigo-500 text-white"
                : "text-zinc-400 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            {voiceReplyEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Ustawienia i klucze API"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNewChat}
            title="Nowy czat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-zinc-300 hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* CHATGPT-STYLE SLIDE-OVER DRAWER SIDEBAR */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-[#14171D] border-r border-white/[0.08] p-3 text-zinc-200">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <button
                type="button"
                onClick={handleNewChat}
                className="flex flex-1 items-center gap-2 rounded-xl bg-white/[0.08] px-3 py-2 text-xs font-bold text-white hover:bg-white/[0.12] cursor-pointer"
              >
                <MessageSquarePlus className="h-4 w-4 text-indigo-400" />
                <span>Nowy czat</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="ml-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-1 calcu-scrollbar">
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Twoje rozmowy ({sessions.length})
              </p>
              {sessions.length === 0 ? (
                <p className="px-2 text-xs text-zinc-500">Brak zapisanych rozmów.</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs cursor-pointer ${
                      s.id === activeSessionId
                        ? "bg-white/[0.1] font-bold text-white"
                        : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                    }`}
                    onClick={() => {
                      setActiveSessionId(s.id);
                      setSidebarOpen(false);
                      setErrorMsg(null);
                    }}
                  >
                    <span className="truncate">{s.title}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = sessions.filter((x) => x.id !== s.id);
                        persistSessions(next);
                        if (activeSessionId === s.id) setActiveSessionId(next[0]?.id || "");
                      }}
                      className="opacity-60 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-white/[0.08] pt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  void handleInstallToDesktop();
                }}
                className="flex w-full items-center gap-2 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-400 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Dodaj na telefon / pulpit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setSettingsOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-xl border border-white/[0.1] px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.06] cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                <span>Ustawienia i klucze API</span>
              </button>
              {standalone && (
                <Link
                  href="/admin"
                  className="block px-3 py-1.5 text-[11px] font-semibold text-zinc-500 hover:text-zinc-200"
                >
                  {userEmail || "Panel Administratora"}
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* SETTINGS MODAL (API Keys, Voice, Mode) */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#14171D] p-5 text-zinc-100 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Ustawienia BLN Agent</h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="block text-[11px] font-bold text-sky-300">
                Token GitHub Models (GPT-4.1 / GPT-4o Vision) - zalecane
              </label>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={githubKey}
                  onChange={(e) => saveSharedKeys(e.target.value, geminiKey, groqKey)}
                  placeholder="github_pat_..."
                  className="flex-1 rounded-xl border border-sky-400/35 bg-[#0E1014] px-3 py-2 text-xs font-mono text-white"
                />
                <button
                  type="button"
                  disabled={testingKey !== null}
                  onClick={() => void testSharedKey("github")}
                  className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
                >
                  {testingKey === "github" ? "..." : "Test"}
                </button>
              </div>

              <label className="block text-[11px] font-bold text-zinc-400 pt-1">
                Klucz API Gemini (AIzaSy...)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => saveSharedKeys(githubKey, e.target.value, groqKey)}
                  placeholder="AIzaSy..."
                  className="flex-1 rounded-xl border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-xs font-mono text-white"
                />
                <button
                  type="button"
                  disabled={testingKey !== null}
                  onClick={() => void testSharedKey("gemini")}
                  className="rounded-xl bg-indigo-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {testingKey === "gemini" ? "..." : "Test"}
                </button>
              </div>

              <label className="block text-[11px] font-bold text-zinc-400 pt-1">
                Klucz API Groq (gsk_...)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={groqKey}
                  onChange={(e) => saveSharedKeys(githubKey, geminiKey, e.target.value)}
                  placeholder="gsk_..."
                  className="flex-1 rounded-xl border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-xs font-mono text-white"
                />
                <button
                  type="button"
                  disabled={testingKey !== null}
                  onClick={() => void testSharedKey("groq")}
                  className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
                >
                  {testingKey === "groq" ? "..." : "Test"}
                </button>
              </div>

              {keyStatus && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    keyStatus.ok
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                  }`}
                >
                  {keyStatus.msg}
                </div>
              )}
            </div>

            <div className="border-t border-white/[0.08] pt-3 space-y-2">
              <label className="block text-[11px] font-bold text-zinc-400">Tryb rozmowy</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "strategy", label: "Rodzinny / Ogólny" },
                    { id: "coding", label: "Programowanie" },
                    { id: "architecture", label: "Nauka i Plany" },
                    { id: "audit", label: "Analiza i Audyt" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-xl py-2 text-xs font-bold cursor-pointer ${
                      mode === m.id
                        ? "bg-indigo-500 text-white"
                        : "bg-white/[0.05] text-zinc-400 hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {installHint && (
        <div className="flex items-center justify-between gap-2 border-b border-indigo-400/20 bg-indigo-500/15 px-4 py-2 text-xs text-indigo-200">
          <span>{installHint}</span>
          <button type="button" onClick={() => setInstallHint(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* EMBEDDED AI BROWSER BAR */}
      {browserOpen && (
        <div className="border-b border-sky-400/35 bg-[#121822] px-4 py-3 space-y-2.5">
          <form onSubmit={(e) => void handleBrowseUrl(e)} className="mx-auto flex max-w-2xl items-center gap-2">
            <Globe className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <input
              type="text"
              value={browserUrl}
              onChange={(e) => setBrowserUrl(e.target.value)}
              placeholder="Wpisz adres strony, np. https://calcupdf.com"
              className="flex-1 rounded-xl border border-white/[0.12] bg-[#0E1014] px-3 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={browserLoading}
              className="rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-extrabold text-zinc-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
            >
              {browserLoading ? "Czytam..." : "Wczytaj dla AI"}
            </button>
            <button
              type="button"
              onClick={() => {
                setBrowserOpen(false);
                setBrowserPage(null);
              }}
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
          {browserPage && (
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-[11px] text-sky-200">
              <span className="truncate">
                Wczytano do pamięci AI: <strong>{browserPage.title}</strong> ({browserPage.text.length} znaków)
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={browserPage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-white underline"
                >
                  Otwórz w karcie
                </a>
                <button
                  type="button"
                  onClick={() => setBrowserPage(null)}
                  className="font-semibold text-sky-200/80 hover:text-white cursor-pointer"
                >
                  Wyczyść
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIVE BLUE VISION BAR (Camera / Screen) */}
      {videoMode !== "off" && (
        <div className="border-b border-sky-400/50 bg-gradient-to-r from-[#0C1D36] via-[#10294D] to-[#0C1D36] px-4 py-2.5 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-16 w-28 rounded-xl border-2 border-sky-400 bg-black object-cover shadow-[0_0_14px_rgba(56,189,248,0.45)]"
            />
            <div className="flex-1 text-xs">
              <p className="inline-flex items-center gap-1.5 font-extrabold text-sky-300">
                <span className="h-2 w-2 rounded-full bg-sky-400 animate-ping" />
                {videoMode === "camera"
                  ? "VISION LIVE AKTYWNY · Kamera widzi obraz"
                  : "VISION LIVE AKTYWNY · AI widzi Twój ekran"}
              </p>
              <p className="text-sky-100/75">
                Tryb ścisłego Vision: zapytania trafiają wyłącznie do modeli widzących obraz.
              </p>
            </div>
            <button
              type="button"
              onClick={stopVideo}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500/40 cursor-pointer"
            >
              Zakończ
            </button>
          </div>
        </div>
      )}

      {/* MAIN CHATGPT-STYLE CONVERSATION AREA */}
      <div className="flex-1 overflow-y-auto px-4 py-6 calcu-scrollbar">
        <div className="mx-auto max-w-2xl space-y-5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center space-y-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                <Sparkles className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  W czym mogę Ci dziś pomóc?
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-zinc-400">
                  Czat AI, generowanie obrazów, rozmowa głosowa i kamera wideo w jednej aplikacji.
                </p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    setImageGenMode(true);
                    setInput("Wygeneruj obraz: ");
                  }}
                  className="rounded-2xl border border-white/[0.08] bg-[#161920] p-3 text-left hover:border-indigo-400/50 cursor-pointer"
                >
                  <ImageIcon className="h-4 w-4 text-amber-400 mb-1.5" />
                  <p className="text-xs font-bold text-white">Stwórz obraz</p>
                  <p className="text-[10.5px] text-zinc-400">Grafika AI z opisu</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceReplyEnabled(true);
                    toggleVoiceMic();
                  }}
                  className="rounded-2xl border border-white/[0.08] bg-[#161920] p-3 text-left hover:border-indigo-400/50 cursor-pointer"
                >
                  <Mic className="h-4 w-4 text-emerald-400 mb-1.5" />
                  <p className="text-xs font-bold text-white">Czat głosowy</p>
                  <p className="text-[10.5px] text-zinc-400">Mów i słuchaj</p>
                </button>
                <button
                  type="button"
                  onClick={() => void startLiveVideo("camera")}
                  className="rounded-2xl border border-white/[0.08] bg-[#161920] p-3 text-left hover:border-indigo-400/50 cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-sky-400 mb-1.5" />
                  <p className="text-xs font-bold text-white">Czat wideo</p>
                  <p className="text-[10.5px] text-zinc-400">Pokaż kamerą</p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSend("Zaproponuj szybki, zdrowy obiad dla rodziny w 20 minut")}
                  className="rounded-2xl border border-white/[0.08] bg-[#161920] p-3 text-left hover:border-indigo-400/50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-indigo-400 mb-1.5" />
                  <p className="text-xs font-bold text-white">Pomysł na dzień</p>
                  <p className="text-[10.5px] text-zinc-400">Rodzina i dom</p>
                </button>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl bg-[#222732] px-4 py-3 text-sm leading-relaxed text-white whitespace-pre-wrap space-y-2"
                    : "space-y-2 text-sm leading-relaxed text-zinc-200 whitespace-pre-wrap"
                }
              >
                {msg.userImagePreview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={msg.userImagePreview}
                    alt="Załączone zdjęcie"
                    className="max-h-48 rounded-xl border border-white/10 object-cover"
                  />
                )}
                <div>{msg.content}</div>
                {msg.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={msg.imageUrl}
                    alt={msg.content}
                    className="mt-2 w-full max-w-md rounded-2xl border border-white/10 shadow-lg"
                  />
                )}
                {msg.role === "assistant" && (
                  <div className="flex items-center gap-3 pt-1 text-[11px] text-zinc-500">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(msg.content);
                        setCopiedId(msg.id);
                        setTimeout(() => setCopiedId(null), 1400);
                      }}
                      className="inline-flex items-center gap-1 hover:text-zinc-200 cursor-pointer"
                    >
                      {copiedId === msg.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === msg.id ? "Skopiowano" : "Kopiuj"}</span>
                    </button>
                    {msg.visionUsed && (
                      <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                        Vision
                      </span>
                    )}
                    {msg.engine && <span className="font-mono text-[10px]">{msg.engine}</span>}
                  </div>
                )}
              </div>
            ))
          )}
          {busy && (
            <div className="text-xs font-semibold text-indigo-400 animate-pulse">
              BLN Agent odpowiada...
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {errorMsg && (
        <div className="mx-auto w-full max-w-2xl px-4 pb-2">
          <div className="flex items-start justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
            <span className="break-words">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Zamknij komunikat błędu"
              className="shrink-0 text-rose-300/80 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* CHATGPT-STYLE FLOATING BOTTOM COMPOSER */}
      <div className="shrink-0 bg-[#0E1014] px-3 pb-4 pt-2 sm:px-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="mx-auto max-w-2xl rounded-3xl border border-white/[0.12] bg-[#161920] p-2 shadow-xl focus-within:border-indigo-400/50"
        >
          {attachedPhoto && (
            <div className="mb-2 flex items-center gap-2 px-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachedPhoto} alt="" className="h-12 w-12 rounded-lg object-cover border border-white/15" />
              <span className="text-xs text-zinc-300 flex-1">Załączono zdjęcie</span>
              <button type="button" onClick={() => setAttachedPhoto(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              title="Dodaj zdjęcie"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setImageGenMode((v) => !v)}
              title="Tryb generowania obrazu"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                imageGenMode
                  ? "bg-amber-400 text-zinc-950"
                  : "text-zinc-400 hover:bg-white/[0.08] hover:text-amber-300"
              }`}
            >
              <ImageIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void startLiveVideo("camera")}
              title="Czat wideo (Kamera)"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                videoMode === "camera"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:bg-white/[0.08] hover:text-emerald-300"
              }`}
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void startLiveVideo("screen")}
              title="Udostępnij ekran"
              className={`hidden sm:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                videoMode === "screen"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:bg-white/[0.08] hover:text-emerald-300"
              }`}
            >
              {videoMode === "screen" ? <MonitorOff className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                imageGenMode
                  ? "Opisz obraz do wygenerowania..."
                  : listening
                    ? "Słucham Cię..."
                    : "Zapytaj BLN Agent o cokolwiek..."
              }
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />

            <button
              type="button"
              onClick={toggleVoiceMic}
              title="Mów głosowo (PL)"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                listening
                  ? "bg-rose-500 text-white animate-pulse"
                  : "text-zinc-300 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-35 cursor-pointer"
              aria-label="Wyślij"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
