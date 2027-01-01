"use client";

import React, { useCallback, useState } from "react";
import { Lock, Mail, ShieldCheck, User as UserIcon, X } from "lucide-react";
import {
  formatFirebaseAuthError,
  registerWithEmailPassword,
  resetPasswordByEmail,
  signInWithEmailPassword,
} from "@/lib/firebase";
import {
  CloudflareTurnstileWidget,
  isTurnstileConfigured,
} from "@/components/CloudflareTurnstileWidget";

interface EmailPasswordAuthModalProps {
  open: boolean;
  lang: "pl" | "en";
  busy: boolean;
  onClose: () => void;
  onGoogleLogin: () => Promise<void>;
  onEmailAuthSuccess: (uid: string, mode: "login" | "register") => Promise<void>;
}

export function EmailPasswordAuthModal({
  open,
  lang,
  busy,
  onClose,
  onGoogleLogin,
  onEmailAuthSuccess,
}: EmailPasswordAuthModalProps) {
  const pl = lang === "pl";
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(
    isTurnstileConfigured() ? null : "turnstile-bypass-not-configured"
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleTokenChange = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  if (!open) return null;

  const verifyTurnstileIfNeeded = async (): Promise<boolean> => {
    if (!isTurnstileConfigured()) return true;
    if (!turnstileToken) {
      setErrorMsg(
        pl
          ? "Potwierdź najpierw weryfikację anty-bot Cloudflare Turnstile."
          : "Please complete the Cloudflare Turnstile verification first."
      );
      return false;
    }
    const res = await fetch("/api/security/turnstile-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: turnstileToken }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMsg(
        data.error ||
          (pl ? "Weryfikacja anty-bot nie powiodła się." : "Bot verification failed.")
      );
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim() || password.length < 6) {
      setErrorMsg(
        pl
          ? "Podaj poprawny adres e-mail oraz hasło (min. 6 znaków)."
          : "Enter a valid email address and password (min. 6 characters)."
      );
      return;
    }

    setSubmitting(true);
    try {
      const humanOk = await verifyTurnstileIfNeeded();
      if (!humanOk) return;

      if (mode === "register") {
        const user = await registerWithEmailPassword(email, password, displayName);
        await onEmailAuthSuccess(user.uid, "register");
        onClose();
      } else {
        const user = await signInWithEmailPassword(email, password);
        await onEmailAuthSuccess(user.uid, "login");
        onClose();
      }
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code || "")
          : "";
      if (code === "auth/email-already-in-use") {
        setErrorMsg(pl ? "Konto z tym adresem e-mail już istnieje. Zaloguj się." : "An account with this email already exists.");
      } else if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
        setErrorMsg(pl ? "Nieprawidłowy e-mail lub hasło." : "Invalid email or password.");
      } else if (code === "auth/weak-password") {
        setErrorMsg(pl ? "Hasło jest za słabe (użyj min. 6 znaków)." : "Password is too weak (min. 6 characters).");
      } else if (code === "auth/operation-not-allowed") {
        setErrorMsg(
          pl
            ? "Włącz metodę E-mail/Hasło w Firebase Console -> Authentication -> Sign-in method."
            : "Enable Email/Password in Firebase Console -> Authentication -> Sign-in method."
        );
      } else {
        setErrorMsg(formatFirebaseAuthError(err, lang));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg(pl ? "Wpisz najpierw swój adres e-mail powyżej." : "Enter your email address first.");
      return;
    }
    setSubmitting(true);
    try {
      await resetPasswordByEmail(email);
      setInfoMsg(
        pl
          ? "Wysłaliśmy link do zresetowania hasła na Twój e-mail."
          : "Password reset link sent to your email."
      );
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err, lang));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Logowanie i rejestracja konta CalcuPDF" : "CalcuPDF Account Sign In"}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-[#D4AF37]/30 bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pl ? "Bezpieczne konto CalcuPDF" : "Secure CalcuPDF Account"}</span>
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#20252B]">
              {mode === "login"
                ? pl ? "Zaloguj się" : "Sign in"
                : pl ? "Załóż darmowe konto" : "Create free account"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#20252B]/12 text-[#5B6472] hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
            aria-label={pl ? "Zamknij" : "Close"}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-full bg-[#F4F1EC] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`rounded-full py-2 text-xs font-extrabold transition cursor-pointer ${
              mode === "login"
                ? "bg-[#20252B] text-white shadow-xs"
                : "text-[#5B6472] hover:text-[#20252B]"
            }`}
          >
            {pl ? "Logowanie" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`rounded-full py-2 text-xs font-extrabold transition cursor-pointer ${
              mode === "register"
                ? "bg-[#20252B] text-white shadow-xs"
                : "text-[#5B6472] hover:text-[#20252B]"
            }`}
          >
            {pl ? "Załóż konto" : "Create account"}
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {mode === "register" && (
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                {pl ? "Imię lub nazwa firmy" : "Name or company"}
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7E8794]" aria-hidden="true" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={pl ? "Np. Jan Kowalski / Moja Firma" : "e.g. Alex Smith"}
                  className="w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-3 py-2.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-[#20252B] mb-1">
              {pl ? "Adres e-mail" : "Email address"}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7E8794]" aria-hidden="true" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nazwa@firma.pl"
                className="w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-3 py-2.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-[#20252B]">
                {pl ? "Hasło (min. 6 znaków)" : "Password (min. 6 chars)"}
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => void handleResetPassword()}
                  className="text-[10.5px] font-bold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  {pl ? "Nie pamiętasz hasła?" : "Forgot password?"}
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7E8794]" aria-hidden="true" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-3 py-2.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Cloudflare Turnstile Bot Protection */}
          <CloudflareTurnstileWidget onTokenChange={handleTokenChange} lang={lang} />

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || busy}
            className="w-full rounded-full bg-[#20252B] py-3 text-xs font-extrabold text-white transition hover:bg-[#A94D0E] disabled:opacity-55 cursor-pointer"
          >
            {submitting
              ? pl ? "Przetwarzanie..." : "Processing..."
              : mode === "login"
                ? pl ? "Zaloguj się e-mailem" : "Sign in with email"
                : pl ? "Załóż konto i zaloguj" : "Create account"}
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <span className="h-px w-full bg-[#20252B]/10" />
          <span className="bg-white px-3 text-[10.5px] font-bold uppercase tracking-wider text-[#7E8794]">
            {pl ? "lub" : "or"}
          </span>
          <span className="h-px w-full bg-[#20252B]/10" />
        </div>

        <button
          type="button"
          disabled={busy || submitting}
          onClick={async () => {
            await onGoogleLogin();
            onClose();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#20252B]/15 bg-[#FAF8F4] py-2.5 text-xs font-extrabold text-[#20252B] transition hover:border-[#E98636] hover:bg-white disabled:opacity-55 cursor-pointer"
        >
          <span>{pl ? "Kontynuuj przez konto Google" : "Continue with Google"}</span>
        </button>
      </div>
    </div>
  );
}
