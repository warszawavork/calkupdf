"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Lock,
  ShieldCheck,
  Unlock,
  Upload,
  X,
} from "lucide-react";
import {
  applyCalcupdfBackupEntriesAtomic,
  BackupValidationResult,
  collectAllCalcupdfLocalStorage,
  parseAndValidateBackupPayload,
  verifyBackupSha256IfPresent,
} from "@/lib/workspaceBackup";
import {
  decryptBackupPayload,
  encryptBackupPayload,
  getEncryptedEnvelopeVersion,
  MAX_ENCRYPTED_ENVELOPE_BYTES,
  MIN_BACKUP_PASSWORD_LENGTH,
} from "@/lib/encryptedBackup";

interface EncryptedBackupModalProps {
  open: boolean;
  onClose: () => void;
  onRestored: (count: number, meta?: { skippedTechnical: boolean; legacyVersion: boolean }) => void;
  onExported: () => void;
  pl: boolean;
}

interface StagedRestore {
  validation: BackupValidationResult;
  envelopeVersion: number | null;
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
  const [staged, setStaged] = useState<StagedRestore | null>(null);
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const clearSensitiveState = () => {
    setPassword("");
    setConfirmPassword("");
    setFileText(null);
    setFileName("");
    setStaged(null);
    setError(null);
  };

  const handleClose = () => {
    clearSensitiveState();
    onClose();
  };

  const handleEncryptedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.normalize("NFC").trim().length < MIN_BACKUP_PASSWORD_LENGTH) {
      setError(
        pl
          ? `Hasło szyfrujące musi mieć co najmniej ${MIN_BACKUP_PASSWORD_LENGTH} znaków.`
          : `Encryption password must be at least ${MIN_BACKUP_PASSWORD_LENGTH} characters.`
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(pl ? "Hasła nie są identyczne." : "Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const payload = collectAllCalcupdfLocalStorage({ backupType: "ENCRYPTED_INNER" });
      const encrypted = await encryptBackupPayload(JSON.stringify(payload), password);
      const blob = new Blob([encrypted], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `calcupdf-sejf-${new Date().toISOString().slice(0, 10)}.calcupdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      clearSensitiveState();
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
    setStaged(null);
    if (f.size > MAX_ENCRYPTED_ENVELOPE_BYTES) {
      setFileName("");
      setFileText(null);
      setError(
        pl
          ? "Wybrany plik przekracza maksymalny bezpieczny limit (8 MB)."
          : "Selected file exceeds the maximum safe size limit (8 MB)."
      );
      e.target.value = "";
      return;
    }
    setFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => {
      setFileText(String(reader.result || ""));
      setError(null);
    };
    reader.onerror = () => {
      setError(pl ? "Nie udało się odczytać pliku." : "Failed to read file.");
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const handleEncryptedDecryptAndStage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStaged(null);
    if (!fileText) {
      setError(
        pl ? "Wybierz zaszyfrowany plik .calcupdf." : "Choose an encrypted .calcupdf file."
      );
      return;
    }
    if (!password.trim()) {
      setError(pl ? "Wpisz hasło do odszyfrowania." : "Enter the decryption password.");
      return;
    }
    setBusy(true);
    try {
      const envelopeVersion = getEncryptedEnvelopeVersion(fileText);
      const decryptedJson = await decryptBackupPayload(fileText, password);
      // Immediately clear password from React state once decryption completes
      setPassword("");

      const shaOk = await verifyBackupSha256IfPresent(decryptedJson);
      if (!shaOk) {
        setError(
          pl
            ? "Suma kontrolna odszyfrowanej kopii nie zgadza się — plik może być uszkodzony."
            : "Decrypted backup checksum mismatch — file may be corrupted."
        );
        return;
      }

      const validated = parseAndValidateBackupPayload(decryptedJson);
      if (!validated.ok) {
        setError(
          validated.error ||
            (pl
              ? "Odszyfrowany plik nie zawiera poprawnej kopii CalcuPDF."
              : "Decrypted file does not contain a valid CalcuPDF backup.")
        );
        return;
      }

      // Stage in memory and require explicit user confirmation before overwriting local data
      setStaged({ validation: validated, envelopeVersion });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "UNSUPPORTED_VERSION") {
        setError(
          pl
            ? "Nieobsługiwana wersja zaszyfrowanego pliku kopii."
            : "Unsupported encrypted backup version."
        );
      } else if (msg === "INVALID_KDF_PARAMS") {
        setError(
          pl
            ? "Plik zawiera nieprawidłowe parametry szyfrowania i został odrzucony."
            : "File contains invalid encryption parameters and was rejected."
        );
      } else if (msg === "WRONG_PASSWORD_OR_CORRUPTED") {
        setError(
          pl
            ? "Błędne hasło lub uszkodzony zaszyfrowany plik kopii."
            : "Wrong password or corrupted encrypted backup file."
        );
      } else {
        setError(
          pl
            ? "Nieprawidłowy plik zaszyfrowanej kopii."
            : "Invalid encrypted backup file."
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmStagedRestore = () => {
    if (!staged) return;
    setError(null);
    const result = applyCalcupdfBackupEntriesAtomic(
      staged.validation.entries,
      undefined,
      restoreMode
    );
    if (!result.ok) {
      setError(
        result.error ||
          (pl
            ? "Niepełne przywracanie — zmiany zostały cofnięte."
            : "Restore failed and was rolled back.")
      );
      return;
    }

    const skippedTechnical =
      (staged.validation.skippedDisallowedKeysCount ?? 0) > 0 ||
      (staged.validation.removedSecretsCount ?? 0) > 0 ||
      result.skippedDisallowedCount > 0;
    const legacyVersion =
      Boolean(staged.validation.isLegacyFormat) || staged.envelopeVersion === 1;

    clearSensitiveState();
    onRestored(result.writtenCount, { skippedTechnical, legacyVersion });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Szyfrowana kopia zapasowa" : "Encrypted backup"}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 dark:bg-black/75 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#DFA44C]/30 bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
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
                  ? "AES-256-GCM + AAD lokalnie w przeglądarce (PBKDF2 600 000 iteracji)."
                  : "Local AES-256-GCM + AAD encryption in your browser (PBKDF2 600,000 iterations)."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={pl ? "Zamknij" : "Close"}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clear data policy summary */}
        <div className="mt-3.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600 space-y-1">
          <p>
            <strong className="text-slate-900">
              {pl ? "Eksportowane:" : "Exported:"}
            </strong>{" "}
            {pl
              ? "dokumenty, oferty, faktury, kontrahenci, katalog, dane firmy, szkice, notatki i foldery Mojego Biurka."
              : "documents, quotes, invoices, contractors, catalog, company profile, drafts, notes, and My Desk folders."}
          </p>
          <p>
            <strong className="text-slate-900">
              {pl ? "Wykluczone:" : "Excluded:"}
            </strong>{" "}
            {pl
              ? "klucze API, hasła, tokeny sesji, dane administratora i sekrety techniczne."
              : "API keys, passwords, session tokens, admin settings, and technical secrets."}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#141923] p-1">
          <button
            type="button"
            onClick={() => {
              setTab("export");
              setStaged(null);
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
              setStaged(null);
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
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-950">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {pl
                  ? "Hasło nie jest nigdzie zapisywane ani wysyłane na serwer. Jego utrata uniemożliwi odzyskanie zaszyfrowanej kopii."
                  : "Your password is never saved or sent to any server. Losing it means the encrypted backup cannot be recovered."}
              </span>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#DCE2EC]">
                {pl
                  ? `Hasło szyfrujące (min. ${MIN_BACKUP_PASSWORD_LENGTH} znaków)`
                  : `Encryption password (min. ${MIN_BACKUP_PASSWORD_LENGTH} chars)`}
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
            {error && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2.5 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {busy
                  ? pl
                    ? "Szyfrowanie..."
                    : "Encrypting..."
                  : pl
                    ? "Pobierz szyfrowany plik .calcupdf"
                    : "Download encrypted .calcupdf"}
              </span>
            </button>
          </form>
        ) : staged ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 space-y-1.5">
              <p className="font-bold">
                {pl
                  ? "Kopia odszyfrowana i zweryfikowana — gotowa do przywrócenia"
                  : "Backup decrypted and verified — ready to restore"}
              </p>
              <p className="text-[11px] text-emerald-900">
                {pl
                  ? `Sekcji: ${staged.validation.count} · Oferty: ${staged.validation.summary?.offersCount ?? 0} · Faktury: ${staged.validation.summary?.invoicesCount ?? 0} · Kontrahenci: ${staged.validation.summary?.contractorsCount ?? 0}`
                  : `Sections: ${staged.validation.count} · Quotes: ${staged.validation.summary?.offersCount ?? 0} · Invoices: ${staged.validation.summary?.invoicesCount ?? 0} · Contractors: ${staged.validation.summary?.contractorsCount ?? 0}`}
              </p>
              {((staged.validation.skippedDisallowedKeysCount ?? 0) > 0 ||
                (staged.validation.removedSecretsCount ?? 0) > 0) && (
                <p className="text-[11px] font-semibold text-amber-800">
                  {pl
                    ? "Niektóre ustawienia techniczne zostały automatycznie pominięte ze względów bezpieczeństwa."
                    : "Some technical settings were automatically skipped for security reasons."}
                </p>
              )}
              {(staged.validation.isLegacyFormat || staged.envelopeVersion === 1) && (
                <p className="text-[11px] text-slate-700">
                  {pl
                    ? "Wykryto starszy format kopii — po przywróceniu zalecamy zapisanie nowej kopii."
                    : "Older backup format detected — we recommend creating a new backup after restoring."}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setRestoreMode("merge")}
                className={`rounded-xl border px-3 py-2 font-semibold transition-colors ${
                  restoreMode === "merge"
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {pl ? "Scal z obecnymi" : "Merge with current"}
              </button>
              <button
                type="button"
                onClick={() => setRestoreMode("replace")}
                className={`rounded-xl border px-3 py-2 font-semibold transition-colors ${
                  restoreMode === "replace"
                    ? "border-amber-600 bg-amber-600 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {pl ? "Zastąp dane Biurka" : "Replace Desk data"}
              </button>
            </div>

            {error && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStaged(null);
                  setError(null);
                }}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {pl ? "Anuluj" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleConfirmStagedRestore}
                className="flex-1 rounded-xl bg-slate-950 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                {pl ? "Zatwierdź i przywróć" : "Confirm & restore"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleEncryptedDecryptAndStage} className="mt-4 space-y-3">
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
            {error && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2.5 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 disabled:opacity-60"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>
                {busy
                  ? pl
                    ? "Odszyfrowywanie..."
                    : "Decrypting..."
                  : pl
                    ? "Sprawdź i przygotuj podgląd"
                    : "Decrypt & preview"}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
