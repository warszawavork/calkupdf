"use client";

import React, { useRef, useState } from "react";
import { Download, Lock, ShieldCheck, Unlock, Upload, X } from "lucide-react";
import {
  applyCalcupdfBackupEntries,
  collectAllCalcupdfLocalStorage,
  parseAndValidateBackupPayload,
} from "@/lib/workspaceBackup";
import {
  decryptBackupPayload,
  encryptBackupPayload,
} from "@/lib/encryptedBackup";

interface EncryptedBackupModalProps {
  open: boolean;
  onClose: () => void;
  onRestored: (count: number) => void;
  onExported: () => void;
  pl: boolean;
}

export function EncryptedBackupModal({
  open,
  onClose,
  onRestored,
  onExported,
  pl,
}: EncryptedBackupModalProps) {
  const [tab, setTab] = useState<"export" | "import">("export");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fileText, setFileText] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleEncryptedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.trim().length < 4) {
      setError(pl ? "Hasło musi mieć co najmniej 4 znaki." : "Password must be at least 4 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError(pl ? "Hasła nie są identyczne." : "Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const payload = collectAllCalcupdfLocalStorage();
      const encrypted = await encryptBackupPayload(JSON.stringify(payload), password);
      const blob = new Blob([encrypted], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `calcupdf-sejf-${new Date().toISOString().slice(0, 10)}.calcupdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPassword("");
      setConfirmPassword("");
      onExported();
      onClose();
    } catch {
      setError(pl ? "Nie udało się zaszyfrować kopii." : "Encryption failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => {
      setFileText(String(reader.result || ""));
      setError(null);
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const handleEncryptedImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fileText) {
      setError(pl ? "Wybierz zaszyfrowany plik .calcupdf." : "Choose an encrypted .calcupdf file.");
      return;
    }
    if (!password.trim()) {
      setError(pl ? "Wpisz hasło do odszyfrowania." : "Enter the decryption password.");
      return;
    }
    setBusy(true);
    try {
      const decryptedJson = await decryptBackupPayload(fileText, password);
      const validated = parseAndValidateBackupPayload(decryptedJson);
      if (!validated.ok) {
        setError(pl ? "Odszyfrowany plik nie zawiera poprawnej kopii CalcuPDF." : "Invalid backup structure.");
        return;
      }
      const restored = applyCalcupdfBackupEntries(validated.entries);
      setPassword("");
      setFileText(null);
      setFileName("");
      onRestored(restored);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("WRONG_PASSWORD")) {
        setError(pl ? "Błędne hasło lub uszkodzony plik." : "Wrong password or corrupted file.");
      } else {
        setError(pl ? "Nieprawidłowy plik zaszyfrowanej kopii." : "Invalid encrypted backup file.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Szyfrowana kopia zapasowa" : "Encrypted backup"}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 dark:bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#DFA44C]/30 bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/15 text-amber-400 dark:text-[#E4AB52]">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-950 dark:text-[#F6F5F2]">
                {pl ? "Szyfrowany sejf kopii (.calcupdf)" : "Encrypted Backup Vault (.calcupdf)"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                {pl
                  ? "AES-256-GCM lokalnie w przeglądarce — bezpieczne przenoszenie między urządzeniami."
                  : "Local AES-256-GCM encryption in your browser for safe transfer across devices."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pl ? "Zamknij" : "Close"}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#141923] p-1">
          <button
            type="button"
            onClick={() => {
              setTab("export");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-colors ${
              tab === "export"
                ? "bg-white dark:bg-[#DFA44C] text-slate-950 dark:text-[#090B0F] shadow-xs"
                : "text-slate-600 dark:text-[#A7B1C2]"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{pl ? "Zaszyfruj i pobierz" : "Encrypt & export"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("import");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-colors ${
              tab === "import"
                ? "bg-white dark:bg-[#DFA44C] text-slate-950 dark:text-[#090B0F] shadow-xs"
                : "text-slate-600 dark:text-[#A7B1C2]"
            }`}
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>{pl ? "Odszyfruj i wczytaj" : "Decrypt & restore"}</span>
          </button>
        </div>

        {tab === "export" ? (
          <form onSubmit={handleEncryptedExport} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#DCE2EC]">
                {pl ? "Hasło szyfrujące (min. 4 znaki)" : "Encryption password (min. 4 chars)"}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#DCE2EC]">
                {pl ? "Powtórz hasło" : "Confirm password"}
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
            {error && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2.5 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{busy ? (pl ? "Szyfrowanie..." : "Encrypting...") : pl ? "Pobierz szyfrowany plik .calcupdf" : "Download encrypted .calcupdf"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleEncryptedImport} className="mt-4 space-y-3">
            <div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/60 dark:bg-[#141923] px-3 py-3 text-xs font-semibold text-slate-700 dark:text-[#DCE2EC] hover:border-amber-400 dark:hover:border-[#DFA44C]"
              >
                <Upload className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
                <span className="truncate">
                  {fileName || (pl ? "Wybierz plik .calcupdf" : "Choose .calcupdf file")}
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".calcupdf,application/json,application/octet-stream"
                onChange={handleFilePick}
                className="hidden"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#DCE2EC]">
                {pl ? "Hasło do odszyfrowania" : "Decryption password"}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
            {error && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2.5 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>{busy ? (pl ? "Odszyfrowywanie..." : "Decrypting...") : pl ? "Odszyfruj i przywróć Biurko" : "Decrypt & restore Desk"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
