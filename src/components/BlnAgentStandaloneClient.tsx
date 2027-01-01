"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { ArrowLeft, LogIn, Sparkles } from "lucide-react";
import { signInWithGoogle, subscribeAuthState } from "@/lib/firebase";
import { AdminBlnAgentPanel } from "@/components/AdminBlnAgentPanel";

export function BlnAgentStandaloneClient() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    let active = true;
    void subscribeAuthState((nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setReady(true);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  const handleLogin = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Nie udało się zalogować.");
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E1014] text-xs font-semibold text-zinc-400">
        Uruchamianie BLN Agent...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E1014] p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#14171D] p-7 text-center text-zinc-100 shadow-2xl space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-indigo-400">
              BLN Agent · Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">BLN Agent</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Zaloguj się na konto administratora, aby otworzyć pełnoekranowe środowisko BLN Agent z podglądem ekranu i dostępem do folderu projektu.
            </p>
          </div>
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
              {errorMsg}
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLogin()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-400 disabled:opacity-50 cursor-pointer"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Logowanie..." : "Zaloguj się jako Administrator"}</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Wróć do CalcuPDF</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E1014] text-zinc-100 flex flex-col">
      <AdminBlnAgentPanel
        standalone
        userEmail={user.email || undefined}
        getAuthToken={async () => {
          return await user.getIdToken();
        }}
      />
    </div>
  );
}
