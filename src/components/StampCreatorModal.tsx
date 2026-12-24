"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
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
import { STUDIO_INPUT_CLS, STUDIO_LABEL_CLS } from "@/components/ui/StudioPrimitives";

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
  const uid = useId();
  const titleId = `${uid}-title`;
  const companyId = `${uid}-company`;
  const nipId = `${uid}-nip`;
  const addressId = `${uid}-address`;
  const contactId = `${uid}-contact`;
  const subtitleId = `${uid}-subtitle`;

  const [companyName, setCompanyName] = useState(initialCompany);
  const [nip, setNip] = useState(initialNip);
  const [address, setAddress] = useState(initialAddress);
  const [contact, setContact] = useState(initialContact);
  const [subtitle, setSubtitle] = useState("");
  const [shape, setShape] = useState<StampShape>("rect");
  const [ink, setInk] = useState<StampInkColor>("navy");
  const [busy, setBusy] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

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

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      if (lastFocusedRef.current && document.contains(lastFocusedRef.current)) {
        lastFocusedRef.current.focus();
      }
    };
  }, [open, busy, onClose]);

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
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#20252B]/65 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              <Stamp className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 id={titleId} className="text-sm font-extrabold text-[#20252B]">
                {pl ? "Kreator pieczątki firmowej (PNG)" : "Company Stamp Creator (PNG)"}
              </h3>
              <p className="text-[11.5px] text-[#5A626C]">
                {pl
                  ? "Przezroczyste tło - wstawisz na dokument lub pobierzesz jako plik PNG."
                  : "Transparent background - apply directly to your document or download PNG."}
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={pl ? "Zamknij kreator pieczątki" : "Close stamp creator"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#5A626C] transition-colors hover:bg-[#EFEBE3] hover:text-[#20252B] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live white-paper preview */}
        <div className="mt-4 flex min-h-[136px] items-center justify-center rounded-xl border border-[#D8D1C6] bg-white p-4">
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
              <label htmlFor={companyId} className={STUDIO_LABEL_CLS}>
                {pl ? "Nazwa firmy" : "Company name"}
              </label>
              <input
                id={companyId}
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className={STUDIO_INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor={nipId} className={STUDIO_LABEL_CLS}>
                {pl ? "NIP / REGON" : "Tax ID / VAT"}
              </label>
              <input
                id={nipId}
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="123-456-32-18"
                className={STUDIO_INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor={addressId} className={STUDIO_LABEL_CLS}>
                {pl ? "Adres siedziby" : "Address"}
              </label>
              <input
                id={addressId}
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="ul. Przykładowa 12, Warszawa"
                className={STUDIO_INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor={contactId} className={STUDIO_LABEL_CLS}>
                {pl ? "Telefon / E-mail" : "Phone / Email"}
              </label>
              <input
                id={contactId}
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="tel. +48 500 000 000"
                className={STUDIO_INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label htmlFor={subtitleId} className={STUDIO_LABEL_CLS}>
              {pl ? "Dopisek (opcjonalnie, np. Prezes Zarządu / Dział Handlowy)" : "Subtitle (optional)"}
            </label>
            <input
              id={subtitleId}
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder={pl ? "np. Dział Handlowy · Usługi Budowlane" : "e.g. Sales Department"}
              className={STUDIO_INPUT_CLS}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5" role="group" aria-label={pl ? "Kształt pieczątki" : "Stamp shape"}>
              <button
                type="button"
                aria-pressed={shape === "rect"}
                onClick={() => setShape("rect")}
                className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  shape === "rect"
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#D8D1C6] bg-white text-[#4A525C] hover:border-[#20252B]/40"
                }`}
              >
                {pl ? "Prostokątna" : "Rectangular"}
              </button>
              <button
                type="button"
                aria-pressed={shape === "round"}
                onClick={() => setShape("round")}
                className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  shape === "round"
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#D8D1C6] bg-white text-[#4A525C] hover:border-[#20252B]/40"
                }`}
              >
                {pl ? "Okrągła" : "Circular"}
              </button>
            </div>

            <div className="flex items-center gap-2" role="group" aria-label={pl ? "Kolor tuszu" : "Ink color"}>
              {INK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={ink === opt.id}
                  onClick={() => setInk(opt.id)}
                  title={pl ? opt.labelPl : opt.labelEn}
                  aria-label={pl ? opt.labelPl : opt.labelEn}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition-transform motion-reduce:transition-none cursor-pointer ${
                    ink === opt.id
                      ? "scale-110 border-[#20252B] ring-2 ring-[#E98636]/55"
                      : "border-[#D8D1C6] opacity-85 hover:opacity-100"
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleDownloadPng}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-3.5 py-2 text-xs font-semibold text-[#20252B] transition-colors hover:bg-[#F3EFE8] disabled:opacity-55 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{pl ? "Pobierz PNG" : "Download PNG"}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleApply}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E98636] px-4 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#DC7524] disabled:opacity-55 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{pl ? "Wstaw pieczątkę na A4" : "Apply stamp to A4"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
