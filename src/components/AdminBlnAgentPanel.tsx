"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  KeyRound,
  Monitor,
  MonitorOff,
  Send,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from "lucide-react";

const STORAGE_KEY_BLN_HISTORY = "calcupdf_bln_agent_history_v1";
const SHARED_API_KEYS_STORAGE = "calcupdf_bln_flow_api_keys_v1";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine?: string;
}

interface AttachedLocalFile {
  name: string;
  content: string;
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

export function AdminBlnAgentPanel({
  getAuthToken,
  standalone = false,
  userEmail,
}: AdminBlnAgentPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Cześć! Jestem BLN Agent (Gemini Vision + automatyczny fallback Groq).\n\nPodłącz folder projektu po lewej lub kliknij Udostępnij ekran u góry - pomogę Ci programować, poprawiać interfejs i analizować błędy krok po kroku.",
    },
  ]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<AgentMode>("coding");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Local Device Folder Access
  const [folderName, setFolderName] = useState<string | null>(null);
  const [localFiles, setLocalFiles] = useState<Array<{ name: string; handle: FileSystemFileHandle }>>([]);
  const [attachedFile, setAttachedFile] = useState<AttachedLocalFile | null>(null);

  // Shared API Keys (synced with BLN FLOW)
  const [keysOpen, setKeysOpen] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [testingKey, setTestingKey] = useState<"gemini" | "groq" | null>(null);
  const [keyStatus, setKeyStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // PWA Install to Desktop / Home Screen
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installHint, setInstallHint] = useState<string | null>(null);

  // Live Screen Share (Vision Mode)
  const [screenSharing, setScreenSharing] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_BLN_HISTORY);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatMessage[];
          if (Array.isArray(parsed) && parsed.length > 0) setMessages(parsed);
        }
        const rawKeys = localStorage.getItem(SHARED_API_KEYS_STORAGE);
        if (rawKeys) {
          const pk = JSON.parse(rawKeys) as { gemini?: string; groq?: string };
          if (typeof pk.gemini === "string") setGeminiKey(pk.gemini);
          if (typeof pk.groq === "string") setGroqKey(pk.groq);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BLN_HISTORY, JSON.stringify(messages.slice(-30)));
    } catch {
      /* ignore */
    }
  }, [messages]);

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
  }, [messages, busy]);

  useEffect(() => {
    return () => {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const saveSharedKeys = (nextGemini: string, nextGroq: string) => {
    setGeminiKey(nextGemini);
    setGroqKey(nextGroq);
    try {
      localStorage.setItem(
        SHARED_API_KEYS_STORAGE,
        JSON.stringify({ gemini: nextGemini.trim(), groq: nextGroq.trim() })
      );
    } catch {
      /* ignore */
    }
  };

  const testSharedKey = async (provider: "gemini" | "groq") => {
    const val = (provider === "gemini" ? geminiKey : groqKey).trim();
    if (!val) {
      setKeyStatus({ ok: false, msg: `Wklej najpierw klucz ${provider.toUpperCase()}.` });
      return;
    }
    setTestingKey(provider);
    setKeyStatus(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setKeyStatus({ ok: false, msg: "Brak aktywnej sesji administratora." });
        return;
      }
      const res = await fetch("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ provider, apiKey: val, useServerEnv: false }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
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

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
      screenStreamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    setErrorMsg(null);
    if (screenSharing) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg("Twoja przeglądarka nie obsługuje udostępniania ekranu (użyj Chrome/Edge).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 5 },
        audio: false,
      });
      screenStreamRef.current = stream;
      setScreenSharing(true);
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        stopScreenShare();
      });
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      /* user cancelled */
    }
  };

  const captureScreenFrame = (): string | null => {
    const video = videoRef.current;
    if (!screenSharing || !video || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }
    const maxW = 1280;
    const scale = Math.min(1, maxW / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  };

  const handleInstallToDesktop = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") {
        setInstallHint("Zainstalowano BLN Agent na pulpicie!");
      }
      return;
    }
    setInstallHint(
      "Uwaga: w trybie Incognito Chrome blokuje instalację aplikacji na pulpit. Otwórz https://calcupdf.com/bln-agent w zwykłym oknie Chrome/Edge -> kliknij Dodaj na pulpit albo ikonę instalacji w pasku adresu (lub menu ⋮ -> Przesyłaj, zapisuj i udostępniaj -> Zainstaluj stronę jako aplikację)."
    );
  };

  const handleConnectLocalFolder = async () => {
    setErrorMsg(null);
    const picker = (window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;
    if (!picker) {
      setErrorMsg("Użyj Chrome lub Edge na komputerze, aby podłączyć lokalny folder.");
      return;
    }
    try {
      const dirHandle = await picker();
      setFolderName(dirHandle.name);
      const collected: Array<{ name: string; handle: FileSystemFileHandle }> = [];
      const entries = (
        dirHandle as unknown as { values: () => AsyncIterable<FileSystemHandle> }
      ).values();
      for await (const entry of entries) {
        if (entry.kind === "file") {
          collected.push({ name: entry.name, handle: entry as FileSystemFileHandle });
          if (collected.length >= 40) break;
        }
      }
      collected.sort((a, b) => a.name.localeCompare(b.name));
      setLocalFiles(collected);
    } catch {
      /* cancelled */
    }
  };

  const handleSelectLocalFile = async (entry: { name: string; handle: FileSystemFileHandle }) => {
    try {
      const file = await entry.handle.getFile();
      const text = await file.text();
      setAttachedFile({ name: entry.name, content: text.slice(0, 12000) });
    } catch {
      setErrorMsg(`Nie udało się odczytać pliku ${entry.name}.`);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = input.trim();
    if (!prompt || busy) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: prompt,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setErrorMsg(null);
    setBusy(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 28000);
    try {
      const token = await getAuthToken();
      if (!token) {
        setErrorMsg("Brak aktywnej sesji administratora.");
        return;
      }
      const screenImageBase64 = captureScreenFrame();
      const res = await fetch("/api/admin/bln-agent", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode,
          attachedFile,
          screenImageBase64,
          customKeys: {
            gemini: geminiKey.trim() || undefined,
            groq: groqKey.trim() || undefined,
          },
          messages: nextHistory
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        engine?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.reply) {
        setErrorMsg(data.error || "BLN Agent nie odpowiedział.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: data.reply || "",
          engine: data.engine,
        },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorMsg("Przekroczono czas oczekiwania (28s). Spróbuj wysłać krótsze zapytanie.");
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Błąd sieci.");
      }
    } finally {
      window.clearTimeout(timeoutId);
      setBusy(false);
    }
  };

  return (
    <div
      className={`flex flex-col bg-[#0E1014] text-zinc-100 ${
        standalone
          ? "min-h-screen"
          : "overflow-hidden rounded-2xl border border-white/[0.08] shadow-2xl min-h-[680px]"
      }`}
    >
      {/* ANTIGRAVITY-STYLE TOP IDE TITLEBAR */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111318] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="text-sm font-bold tracking-tight text-white">BLN Agent</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-semibold text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>Gemini + Groq</span>
          </span>
          {standalone && userEmail && (
            <span className="hidden md:inline text-[11px] text-zinc-500">{userEmail}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-semibold transition cursor-pointer ${
              screenSharing
                ? "bg-emerald-500 text-zinc-950"
                : "border border-white/[0.1] bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
            }`}
          >
            {screenSharing ? (
              <MonitorOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Monitor className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            )}
            <span>{screenSharing ? "Ekran LIVE" : "Udostępnij ekran"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleConnectLocalFolder()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 text-[11.5px] font-semibold text-zinc-200 transition hover:bg-white/[0.09] cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
            <span>{folderName ? folderName : "Otwórz folder"}</span>
          </button>

          <button
            type="button"
            onClick={() => setKeysOpen((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-semibold transition cursor-pointer ${
              keysOpen
                ? "bg-indigo-500 text-white"
                : "border border-white/[0.1] bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Klucze API</span>
          </button>

          <button
            type="button"
            onClick={() => void handleInstallToDesktop()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white text-zinc-950 px-3 text-[11.5px] font-bold transition hover:bg-zinc-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Dodaj na pulpit</span>
          </button>

          {!standalone ? (
            <a
              href="/bln-agent"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[11px] font-semibold text-zinc-300 hover:text-white"
              title="Otwórz pełnoekranową aplikację /bln-agent"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <Link
              href="/admin"
              className="inline-flex h-8 items-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[11px] font-semibold text-zinc-300 hover:text-white"
            >
              Admin
            </Link>
          )}
        </div>
      </header>

      {/* Collapsible Shared API Keys Drawer */}
      {keysOpen && (
        <div className="border-b border-white/[0.08] bg-[#14171D] px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
            <span>Wspólne klucze API (BLN Agent + BLN FLOW)</span>
            <button
              type="button"
              onClick={() => setKeysOpen(false)}
              className="text-zinc-500 hover:text-white cursor-pointer"
            >
              Zamknij
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <div className="flex gap-1.5">
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => saveSharedKeys(e.target.value, groqKey)}
                placeholder="Gemini API Key (AIzaSy...)"
                className="flex-1 rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-1.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-indigo-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={testingKey !== null}
                onClick={() => void testSharedKey("gemini")}
                className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-400 disabled:opacity-50 cursor-pointer"
              >
                {testingKey === "gemini" ? "..." : "Test"}
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                type="password"
                value={groqKey}
                onChange={(e) => saveSharedKeys(geminiKey, e.target.value)}
                placeholder="Groq API Key (gsk_...)"
                className="flex-1 rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-1.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={testingKey !== null}
                onClick={() => void testSharedKey("groq")}
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
              >
                {testingKey === "groq" ? "..." : "Test"}
              </button>
            </div>
          </div>
          {keyStatus && (
            <div
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                keyStatus.ok
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
              }`}
            >
              {keyStatus.msg}
            </div>
          )}
        </div>
      )}

      {installHint && (
        <div className="flex items-center justify-between gap-2 border-b border-indigo-400/20 bg-indigo-500/10 px-4 py-2 text-xs text-indigo-200">
          <span>{installHint}</span>
          <button
            type="button"
            onClick={() => setInstallHint(null)}
            className="text-indigo-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2-COLUMN ANTIGRAVITY IDE BODY */}
      <div className="flex flex-1 flex-col lg:flex-row min-h-0">
        {/* Left Explorer & Mode Rail */}
        <aside className="w-full lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#111318] p-3 space-y-4">
          {screenSharing && (
            <div className="overflow-hidden rounded-xl border border-emerald-500/40 bg-[#0E1014] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold text-emerald-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  VISION LIVE
                </span>
                <button
                  type="button"
                  onClick={stopScreenShare}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  Stop
                </button>
              </div>
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full rounded-lg bg-black aspect-video object-cover"
              />
            </div>
          )}

          <div className="space-y-1">
            <p className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Tryb Agenta
            </p>
            <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
              {(
                [
                  { id: "coding", label: "Programowanie", icon: Code2 },
                  { id: "architecture", label: "Architektura", icon: Sparkles },
                  { id: "audit", label: "Audyt kodu", icon: FileCode2 },
                  { id: "strategy", label: "Strategia", icon: Terminal },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-white/[0.1] text-white font-semibold"
                        : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? "text-indigo-400" : "text-zinc-500"}`} aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1 border-t border-white/[0.06] pt-3">
            <p className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Explorer {folderName ? `· ${folderName}` : ""}
            </p>
            {localFiles.length === 0 ? (
              <p className="px-2 py-1 text-[11px] text-zinc-500">
                Kliknij „Otwórz folder”, aby przeglądać pliki z dysku.
              </p>
            ) : (
              <div className="max-h-[300px] space-y-0.5 overflow-y-auto calcu-scrollbar">
                {localFiles.map((f) => {
                  const active = attachedFile?.name === f.name;
                  return (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => void handleSelectLocalFile(f)}
                      className={`flex w-full items-center gap-2 truncate rounded-lg px-2 py-1.5 text-left text-[11.5px] transition cursor-pointer ${
                        active
                          ? "bg-indigo-500/20 text-indigo-200 font-semibold"
                          : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                      }`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                      <span className="truncate">{f.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Right Centered Antigravity Agent Conversation Canvas */}
        <section className="flex flex-1 flex-col min-w-0 bg-[#0E1014]">
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 calcu-scrollbar">
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] rounded-2xl border border-white/[0.08] bg-[#1A1E26] px-4 py-3 text-[13px] leading-relaxed text-zinc-100 whitespace-pre-wrap"
                      : "space-y-2 text-[13.5px] leading-relaxed text-zinc-200 whitespace-pre-wrap"
                  }
                >
                  {msg.role === "assistant" && (
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-400">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/20 text-indigo-300">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span>BLN Agent</span>
                      {msg.engine && (
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                          {msg.engine}
                        </span>
                      )}
                    </div>
                  )}
                  <div className={msg.role === "assistant" ? "pl-7" : ""}>{msg.content}</div>
                  {msg.role === "assistant" && msg.id !== "welcome" && (
                    <div className="pl-7 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(msg.content);
                          setCopiedId(msg.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-200 cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" /> Skopiowano
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Kopiuj odpowiedź
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {busy && (
                <div className="pl-7 text-xs font-medium text-indigo-400 animate-pulse">
                  BLN Agent myśli i analizuje...
                </div>
              )}
              <div ref={endRef} />
            </div>
          </div>

          {errorMsg && (
            <div className="mx-auto w-full max-w-3xl px-4 pb-2">
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
                {errorMsg}
              </div>
            </div>
          )}

          {/* Floating Bottom Antigravity Composer */}
          <div className="border-t border-white/[0.06] bg-[#0E1014] px-4 py-4 sm:px-8">
            <form
              onSubmit={(e) => void handleSend(e)}
              className="mx-auto max-w-3xl rounded-2xl border border-white/[0.1] bg-[#161920] p-2.5 shadow-lg focus-within:border-indigo-400/50 transition"
            >
              {attachedFile && (
                <div className="mb-2 flex items-center justify-between rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-200">
                  <span className="truncate">Załączony plik: {attachedFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    className="text-indigo-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Napisz zadanie dla BLN Agent..."
                  className="flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMessages(messages.slice(0, 1))}
                    title="Wyczyść rozmowę"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 text-xs font-bold text-white transition hover:bg-indigo-400 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Wyślij</span>
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
