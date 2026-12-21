"use client";

import React, { useMemo, useState } from "react";
import { Check, Download, Stamp, X } from "lucide-react";
import {
  buildCompanyStampSvg,
  renderStampToPngDataUrl,
  STAMP_INK_HEX,
  StampConfig,
  StampInkColor,
  StampShape,
  stampSvgToDataUrl,
} from "@/lib/stampGenerator";

interface StampCreatorModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (pngDataUrl: string, config: StampConfig) => void;
  initialCompany?: string;
  initialNip?: string;
  initialAddress?: string;
  initialContact?: string;
  lang?: "pl" | "en";
}

const INK_OPTIONS: Array<{ id: StampInkColor; labelPl: string; labelEn: string }> = [
  { id: "navy", labelPl: "Granatowy", labelEn: "Navy" },
  { id: "black", labelPl: "Czarny", labelEn: "Black" },
  { id: "crimson", labelPl: "Karmazynowy", labelEn: "Crimson" },
  { id: "emerald", labelPl: "Szmaragdowy", labelEn: "Emerald" },
];

export function StampCreatorModal({
  open,
  onClose,
  onApply,
  initialCompany = "TWOJA FIRMA SP. Z O.O.",
  initialNip = "",
  initialAddress = "",
  initialContact = "",
  lang = "pl",
}: StampCreatorModalProps) {
  const pl = lang === "pl";
  const [companyName, setCompanyName] = useState(initialCompany);
  const [nip, setNip] = useState(initialNip);
  const [address, setAddress] = useState(initialAddress);
  const [contact, setContact] = useState(initialContact);
  const [subtitle, setSubtitle] = useState("");
  const [shape, setShape] = useState<StampShape>("rect");
  const [ink, setInk] = useState<StampInkColor>("navy");
  const [busy, setBusy] = useState(false);

  const config: StampConfig = useMemo(
    () => ({
      companyName,
      nip,
      address,
      contact,
      subtitle,
      shape,
      ink,
    }),
    [companyName, nip, address, contact, subtitle, shape, ink]
  );

  const previewUrl = useMemo(
    () => stampSvgToDataUrl(buildCompanyStampSvg(config)),
    [config]
  );

  if (!open) return null;

  const handleApply = async () => {
    setBusy(true);
    try {
      const png = await renderStampToPngDataUrl(config);
      onApply(png, config);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPng = async () => {
    setBusy(true);
    try {
      const png = await renderStampToPngDataUrl(config);
      const a = document.createElement("a");
      a.href = png;
      a.download = `pieczatka-${shape}.png`;
      a.click();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Kreator pieczątki firmowej" : "Company stamp creator"}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 dark:bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#DFA44C]/30 bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/15 text-amber-400 dark:text-[#E4AB52]">
              <Stamp className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-950 dark:text-[#F6F5F2]">
                {pl ? "Kreator pieczątki firmowej (PNG)" : "Company Stamp Creator (PNG)"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                {pl
                  ? "Przezroczyste tło — wstawisz na dokument lub pobierzesz jako plik PNG."
                  : "Transparent background — apply directly to your document or download PNG."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pl ? "Zamknij" : "Close"}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live white-paper preview */}
        <div className="mt-4 flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white p-4 min-h-[136px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={pl ? "Podgląd pieczątki firmowej" : "Company stamp preview"}
            className={shape === "round" ? "h-32 w-32 object-contain" : "max-h-28 w-auto object-contain"}
          />
        </div>

        {/* Controls */}
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2]">
                {pl ? "Nazwa firmy" : "Company name"}
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2]">
                {pl ? "NIP / REGON" : "Tax ID / VAT"}
              </label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="123-456-32-18"
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2]">
                {pl ? "Adres siedziby" : "Address"}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="ul. Przykładowa 12, Warszawa"
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2]">
                {pl ? "Telefon / E-mail" : "Phone / Email"}
              </label>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="tel. +48 500 000 000"
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2]">
              {pl ? "Dopisek (opcjonalnie, np. Prezes Zarządu / Dział Handlowy)" : "Subtitle (optional)"}
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder={pl ? "np. Dział Handlowy · Usługi Budowlane" : "e.g. Sales Department"}
              className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShape("rect")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shape === "rect"
                    ? "border-slate-950 dark:border-[#DFA44C] bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                    : "border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2]"
                }`}
              >
                {pl ? "Prostokątna" : "Rectangular"}
              </button>
              <button
                type="button"
                onClick={() => setShape("round")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shape === "round"
                    ? "border-slate-950 dark:border-[#DFA44C] bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                    : "border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2]"
                }`}
              >
                {pl ? "Okrągła" : "Circular"}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {INK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInk(opt.id)}
                  title={pl ? opt.labelPl : opt.labelEn}
                  aria-label={pl ? opt.labelPl : opt.labelEn}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform ${
                    ink === opt.id
                      ? "scale-110 border-slate-950 dark:border-[#F5DCAB] ring-2 ring-amber-400/50"
                      : "border-slate-200 dark:border-white/15 opacity-80 hover:opacity-100"
                  }`}
                >
                  <span
                    className="h-4.5 w-4.5 rounded-full"
                    style={{ backgroundColor: STAMP_INK_HEX[opt.id] }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-50 dark:hover:bg-[#19202D]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{pl ? "Pobierz PNG" : "Download PNG"}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:from-[#F0C173] dark:hover:to-[#DFA44C]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{pl ? "Wstaw pieczątkę na A4" : "Apply stamp to A4"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
