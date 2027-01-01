"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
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
}

type AgentMode = "coding" | "architecture" | "audit" | "strategy";

export function AdminBlnAgentPanel({ getAuthToken }: AdminBlnAgentPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Cześć! Jestem **BLN Agent** - Twój osobisty asystent programistyczny i strategiczny w Panelu Admina (Gemini + automatyczny fallback Groq).\n\nMożesz podłączyć lokalny folder projektu (`Podłącz folder`), wybrać dowolny plik i poprosić mnie o napisanie kodu, audyt lub nową funkcję.",
    },
  ]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<AgentMode>("coding");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Local Device Folder Access (Browser File System Access API)
  const [folderName, setFolderName] = useState<string | null>(null);
  const [localFiles, setLocalFiles] = useState<Array<{ name: string; handle: FileSystemFileHandle }>>([]);
  const [attachedFile, setAttachedFile] = useState<AttachedLocalFile | null>(null);

  // PWA Install to Desktop / Home Screen
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installHint, setInstallHint] = useState<string | null>(null);

  // Shared API Keys (synced with BLN FLOW)
  const [keysOpen, setKeysOpen] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [testingKey, setTestingKey] = useState<"gemini" | "groq" | null>(null);
  const [keyStatus, setKeyStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Live Screen Share (Vision Mode via getDisplayMedia)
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BLN_HISTORY, JSON.stringify(messages.slice(-30)));
    } catch {
      /* ignore */
    }
  }, [messages]);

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
      /* user cancelled screen share */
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

  useEffect(() => {
    return () => {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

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

  const handleInstallToDesktop = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") {
        setInstallHint("Dodano BLN Agent / CalcuPDF na pulpit!");
      }
      return;
    }
    setInstallHint(
      "Aby dodać BLN Agent na pulpit: w Chrome/Edge kliknij ikonę instalacji w pasku adresu (prawa strona) -> Zainstaluj, a na telefonie: Udostępnij -> Do ekranu początkowego."
    );
  };

  const handleConnectLocalFolder = async () => {
    setErrorMsg(null);
    const picker = (window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;

    if (!picker) {
      setErrorMsg(
        "Twoja przeglądarka nie obsługuje bezpośredniego dostępu do folderu. Użyj Chrome lub Edge na komputerze."
      );
      return;
    }

    try {
      const dirHandle = await picker();
      setFolderName(dirHandle.name);
      const collected: Array<{ name: string; handle: FileSystemFileHandle }> = [];
      const entries = (
        dirHandle as unknown as {
          values: () => AsyncIterable<FileSystemHandle>;
        }
      ).values();

      for await (const entry of entries) {
        if (entry.kind === "file") {
          collected.push({
            name: entry.name,
            handle: entry as FileSystemFileHandle,
          });
          if (collected.length >= 40) break;
        }
      }
      collected.sort((a, b) => a.name.localeCompare(b.name));
      setLocalFiles(collected);
    } catch {
      /* user cancelled picker */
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

    try {
      const token = await getAuthToken();
      if (!token) {
        setErrorMsg("Brak aktywnej sesji administratora.");
        return;
      }
      const screenImageBase64 = captureScreenFrame();
      const res = await fetch("/api/admin/bln-agent", {
        method: "POST",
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
      setErrorMsg(err instanceof Error ? err.message : "Błąd sieci.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Executive Dark-Gold Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-r from-[#1A1E24] via-[#242A33] to-[#171B20] p-5 text-white shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#B8860B] via-[#F2D078] to-[#C98930]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E9C37E]/45 bg-[#20252B] text-[#F2D078]">
              <Terminal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-white">
                  BLN Agent
                </h2>
                <span className="rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F2D078]">
                  Gemini + Groq Auto-Failover
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#C5CCD6]">
                Twój prywatny agent AI do programowania, audytu i pracy z plikami z komputera.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                screenSharing
                  ? "bg-emerald-500 text-[#1A1E24] shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                  : "border border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
            >
              {screenSharing ? (
                <MonitorOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{screenSharing ? "Zatrzymaj ekran (LIVE)" : "Udostępnij ekran"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleConnectLocalFolder()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E9C37E]/40 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20 cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#F2D078]" aria-hidden="true" />
              <span>{folderName ? `Folder: ${folderName}` : "Podłącz folder"}</span>
            </button>

            <button
              type="button"
              onClick={() => setKeysOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                keysOpen
                  ? "bg-[#F2D078] text-[#1A1E24]"
                  : "border border-[#E9C37E]/40 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Klucze API</span>
            </button>

            <button
              type="button"
              onClick={() => void handleInstallToDesktop()}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#E9C37E] px-4 py-2 text-xs font-extrabold text-[#1A1E24] transition hover:brightness-105 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dodaj na pulpit</span>
            </button>
          </div>
        </div>

        {keysOpen && (
          <div className="mt-4 rounded-2xl border border-[#F2D078]/30 bg-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#F7DF9C]">
              <span>Wspólne klucze API (działają w BLN Agent i BLN FLOW)</span>
              <button
                type="button"
                onClick={() => setKeysOpen(false)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                Zamknij
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => saveSharedKeys(e.target.value, groqKey)}
                  placeholder="Klucz Gemini (AIzaSy...)"
                  className="flex-1 rounded-xl border border-white/15 bg-[#1A1E24] px-3 py-2 text-xs font-mono text-white placeholder:text-white/40 focus:border-[#F2D078] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={testingKey !== null}
                  onClick={() => void testSharedKey("gemini")}
                  className="rounded-xl bg-[#F2D078] px-3 py-2 text-xs font-extrabold text-[#1A1E24] disabled:opacity-50 cursor-pointer"
                >
                  {testingKey === "gemini" ? "..." : "Test"}
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={groqKey}
                  onChange={(e) => saveSharedKeys(geminiKey, e.target.value)}
                  placeholder="Klucz Groq (gsk_...)"
                  className="flex-1 rounded-xl border border-white/15 bg-[#1A1E24] px-3 py-2 text-xs font-mono text-white placeholder:text-white/40 focus:border-[#F2D078] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={testingKey !== null}
                  onClick={() => void testSharedKey("groq")}
                  className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-extrabold text-[#1A1E24] disabled:opacity-50 cursor-pointer"
                >
                  {testingKey === "groq" ? "..." : "Test"}
                </button>
              </div>
            </div>
            {keyStatus && (
              <div
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  keyStatus.ok
                    ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                    : "bg-rose-500/20 text-rose-200 border border-rose-400/30"
                }`}
              >
                {keyStatus.msg}
              </div>
            )}
          </div>
        )}

        {installHint && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#F2D078]/30 bg-white/10 px-3.5 py-2 text-xs text-[#F7DF9C]">
            <span>{installHint}</span>
            <button
              type="button"
              onClick={() => setInstallHint(null)}
              className="text-white/70 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Main Agent Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Live Screen Preview + Connected Local Files + Modes */}
        <aside className="lg:col-span-3 space-y-3">
          {screenSharing && (
            <div className="overflow-hidden rounded-2xl border border-emerald-400/50 bg-[#1A1E24] p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[10.5px] font-extrabold text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  EKRAN NA ŻYWO (VISION)
                </span>
                <button
                  type="button"
                  onClick={stopScreenShare}
                  className="text-white/70 hover:text-white cursor-pointer"
                >
                  Stop
                </button>
              </div>
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full rounded-xl border border-white/10 bg-black aspect-video object-cover"
              />
              <p className="text-[10px] text-white/70">
                Każda Twoja wiadomość automatycznie wysyła aktualny podgląd ekranu do BLN Agent.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-[#20252B]/10 bg-white p-3.5 space-y-2">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6B7482]">
              Tryb pracy agenta
            </p>
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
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
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-[#20252B] text-[#F2D078]"
                        : "bg-[#FAF8F4] text-[#4E5866] hover:text-[#20252B]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {localFiles.length > 0 && (
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-3.5 space-y-2">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6B7482]">
                Pliki z folderu ({localFiles.length})
              </p>
              <div className="max-h-[260px] space-y-1 overflow-y-auto calcu-scrollbar">
                {localFiles.map((f) => {
                  const active = attachedFile?.name === f.name;
                  return (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => void handleSelectLocalFile(f)}
                      className={`flex w-full items-center gap-2 truncate rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#FAF6EE] text-[#A94D0E] border border-[#D4AF37]/40"
                          : "text-[#4E5866] hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{f.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Right: Chat Stream & Composer */}
        <section className="lg:col-span-9 flex flex-col rounded-3xl border border-[#20252B]/10 bg-white shadow-sm overflow-hidden">
          <div className="flex-1 min-h-[380px] max-h-[540px] overflow-y-auto p-4 sm:p-5 space-y-3 calcu-scrollbar">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[#20252B] text-white"
                      : "border border-[#20252B]/10 bg-[#FAF8F4] text-[#20252B]"
                  }`}
                >
                  <div>{msg.content}</div>
                  {msg.role === "assistant" && msg.id !== "welcome" && (
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#20252B]/8 pt-2 text-[10.5px] text-[#6B7482]">
                      <span>{msg.engine ? `Silnik: ${msg.engine.toUpperCase()}` : "BLN Agent"}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(msg.content);
                          setCopiedId(msg.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex items-center gap-1 font-bold text-[#A94D0E] hover:underline cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3" /> Skopiowano
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Kopiuj
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="text-xs font-bold text-[#A94D0E] animate-pulse">
                BLN Agent analizuje i pisze odpowiedź...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {errorMsg && (
            <div className="mx-4 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={(e) => void handleSend(e)} className="border-t border-[#20252B]/8 bg-[#FAF8F4] p-3 space-y-2">
            {attachedFile && (
              <div className="flex items-center justify-between rounded-xl border border-[#D4AF37]/40 bg-white px-3 py-1.5 text-[11px] font-bold text-[#20252B]">
                <span className="truncate">Załączony plik: {attachedFile.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="text-[#6B7482] hover:text-rose-600 cursor-pointer"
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
                placeholder="Napisz zadanie dla BLN Agent (np. napisz funkcję, sprawdź plik, zrób plan)..."
                className="flex-1 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2.5 text-xs text-[#20252B] focus:border-[#D4AF37] focus:outline-none"
              />
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setMessages(messages.slice(0, 1))}
                  title="Wyczyść czat"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#20252B]/12 bg-white text-[#6B7482] hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#20252B] px-4 text-xs font-extrabold text-[#F2D078] transition hover:bg-[#A94D0E] hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wyślij</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
