"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Building2,
  Check,
  Cloud,
  Download,
  Loader2,
  Move,
  Palette,
  Plus,
  Search,
  SearchCheck,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import {
  DEFAULT_OFFER_DATA,
  DEFAULT_OFFER_STYLE,
  OfferStyle,
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_STYLE,
  STYLE_PALETTES,
} from "@/types/offer";
import {
  CatalogItem,
  filterCatalogItems,
  loadCatalogItems,
  saveCatalogItems,
  upsertCatalogItem,
} from "@/lib/catalog";
import {
  CompanyAutoApplyPrefs,
  CompanyEmployee,
  DEFAULT_COMPANY_AUTO_APPLY_PREFS,
  loadActiveEmployeeId,
  loadCompanyAutoApplyPrefs,
  loadCompanyEmployees,
  saveActiveEmployeeId,
  saveCompanyAutoApplyPrefs,
  saveCompanyEmployees,
} from "@/lib/companyTeam";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import type { User } from "firebase/auth";
import {
  deleteCurrentAuthAccount,
  isFirebaseConfigured,
  subscribeAuthState,
} from "@/lib/firebase";
import {
  deleteCompanyCloudData,
  pushCompanyToCloud,
  WORKSPACE_SYNC_EVENT,
} from "@/lib/cloudSync";
import { WatermarkConstructorModal } from "./WatermarkConstructorModal";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

const SignaturePad = dynamic(
  () => import("./SignaturePad").then((m) => m.SignaturePad),
  { ssr: false }
);

const INPUT_CLS =
  "w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-[15px] font-medium text-[#20252B] placeholder:text-[#646C76] transition-colors focus:border-[#A94D0E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98636]/20";
const LABEL_CLS = "mb-1.5 block text-[12.5px] font-bold tracking-tight text-[#20252B]";

interface CompanyFormState {
  companyName: string;
  companySubtitle: string;
  companyNip: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;
}

export function CompanySettingsStudio() {
  const [company, setCompany] = useState<CompanyFormState>({
    companyName: DEFAULT_OFFER_DATA.companyName,
    companySubtitle: DEFAULT_OFFER_DATA.companySubtitle,
    companyNip: DEFAULT_OFFER_DATA.companyNip ?? "",
    contactAddress: DEFAULT_OFFER_DATA.contactAddress,
    contactPhone: DEFAULT_OFFER_DATA.contactPhone,
    contactEmail: DEFAULT_OFFER_DATA.contactEmail,
  });
  const [style, setStyle] = useState<OfferStyle>(DEFAULT_OFFER_STYLE);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [mfLoading, setMfLoading] = useState(false);
  const [mfNotice, setMfNotice] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [lang, setLang] = useState<Lang>("pl");
  const pl = lang === "pl";

  useEffect(() => {
    const syncLang = () => {
      try {
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setLang(saved);
      } catch {
        // ignore
      }
    };
    syncLang();
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (active) setCloudUser(u);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  // Row 2: Team / Employees
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string | null>(null);
  const [empName, setEmpName] = useState("");
  const [empRole, setEmpRole] = useState("Doradca klienta");
  const [empPhone, setEmpPhone] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empSig, setEmpSig] = useState<string | null>(null);

  // Row 3: Company Catalog
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemUnit, setItemUnit] = useState("szt.");
  const [itemNetPrice, setItemNetPrice] = useState("100");
  const [itemVatRate, setItemVatRate] = useState<string>("23");

  const logoInputRef = useRef<HTMLInputElement>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);
  const [watermarkModalOpen, setWatermarkModalOpen] = useState(false);
  const [autoApplyPrefs, setAutoApplyPrefs] = useState<CompanyAutoApplyPrefs>(
    DEFAULT_COMPANY_AUTO_APPLY_PREFS
  );
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const hydrateFromStorage = () => {
      try {
        const rawComp = localStorage.getItem(STORAGE_KEY_COMPANY);
        if (rawComp) {
          const parsed = JSON.parse(rawComp);
          setCompany((prev) => ({
            companyName: parsed.companyName ?? prev.companyName,
            companySubtitle: parsed.companySubtitle ?? prev.companySubtitle,
            companyNip: parsed.companyNip ?? prev.companyNip,
            contactAddress: parsed.contactAddress ?? prev.contactAddress,
            contactPhone: parsed.contactPhone ?? prev.contactPhone,
            contactEmail: parsed.contactEmail ?? prev.contactEmail,
          }));
        }
        const rawStyle = localStorage.getItem(STORAGE_KEY_STYLE);
        if (rawStyle) {
          const parsedStyle = JSON.parse(rawStyle);
          setStyle((prev) => ({ ...prev, ...parsedStyle }));
        }
      } catch {
        // ignore
      }
      setEmployees(loadCompanyEmployees());
      setActiveEmployeeId(loadActiveEmployeeId());
      setAutoApplyPrefs(loadCompanyAutoApplyPrefs());
      setCatalog(loadCatalogItems());
    };

    const timer = window.setTimeout(hydrateFromStorage, 0);
    window.addEventListener(WORKSPACE_SYNC_EVENT, hydrateFromStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(WORKSPACE_SYNC_EVENT, hydrateFromStorage);
    };
  }, []);

  const flashBanner = (msg: string) => {
    setSavedBanner(msg);
    window.setTimeout(() => setSavedBanner((curr) => (curr === msg ? null : curr)), 3000);
  };

  const handleSaveCompanyAndStyle = async () => {
    try {
      localStorage.setItem(STORAGE_KEY_COMPANY, JSON.stringify(company));
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(style));
      saveCompanyAutoApplyPrefs(autoApplyPrefs);
      if (cloudUser) {
        setCloudBusy(true);
        await pushCompanyToCloud(cloudUser.uid, { force: true });
        flashBanner("Zapisano lokalnie i zsynchronizowano z chmurą Google!");
      } else {
        flashBanner("Zapisano dane firmy i styl! Nowe oferty i faktury użyją ich automatycznie.");
      }
    } catch (err) {
      flashBanner(
        err instanceof Error
          ? err.message
          : "Nie udało się zapisać w pamięci przeglądarki."
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteCloudData = async () => {
    if (!cloudUser) return;
    if (
      !window.confirm(
        "Czy na pewno chcesz trwale usunąć dane firmy z chmury Google (RODO Art. 17)?"
      )
    ) {
      return;
    }
    setCloudBusy(true);
    try {
      await deleteCompanyCloudData(cloudUser.uid);
      flashBanner("Usunięto trwale dane firmy z chmury Google (RODO Art. 17).");
    } catch {
      flashBanner("Nie udało się usunąć danych z chmury.");
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteFullAccount = async () => {
    if (!cloudUser) return;
    if (
      !window.confirm(
        "Czy na pewno chcesz trwale usunąć zarówno dane firmy z chmury, jak i swoje konto logowania Firebase Auth (pełne usunięcie RODO Art. 17)?"
      )
    ) {
      return;
    }
    setCloudBusy(true);
    try {
      await deleteCompanyCloudData(cloudUser.uid);
      await deleteCurrentAuthAccount();
      flashBanner("Usunięto trwale dane firmy oraz konto logowania (RODO Art. 17).");
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/requires-recent-login") {
        flashBanner(
          "Dane z chmury usunięte. Aby usunąć samo konto logowania Google, wyloguj się, zaloguj ponownie i kliknij ponownie."
        );
      } else {
        flashBanner("Nie udało się w pełni usunąć konta - spróbuj ponownie lub napisz na kontakt@calcupdf.com.");
      }
    } finally {
      setCloudBusy(false);
    }
  };

  const handleLookupNip = async () => {
    const clean = company.companyNip.replace(/[^0-9]/g, "");
    if (clean.length !== 10) {
      setMfNotice("Wpisz poprawny 10-cyfrowy numer NIP.");
      return;
    }
    setMfLoading(true);
    setMfNotice(null);
    try {
      const res = await fetch(`/api/vat-check?nip=${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (!res.ok || !json.found) {
        setMfNotice(json.error || "Nie znaleziono firmy w Białej Liście MF.");
        return;
      }
      setCompany((prev) => ({
        ...prev,
        companyName: json.name || prev.companyName,
        contactAddress: json.address || prev.contactAddress,
      }));
      setMfNotice(`✓ Pobrano z MF · Status VAT: ${json.statusVat || "Czynny"}`);
    } catch {
      setMfNotice("Błąd połączenia z API Ministerstwa Finansów.");
    } finally {
      setMfLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 480,
        maxHeight: 480,
        quality: 0.85,
      });
      setStyle((prev) => ({ ...prev, logoDataUrl: compressed, showLogo: true }));
    } catch {
      // ignore
    } finally {
      e.target.value = "";
    }
  };

  const handleWatermarkImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 640,
        maxHeight: 640,
        quality: 0.82,
      });
      setStyle((prev) => ({
        ...prev,
        watermarkImageDataUrl: compressed,
        watermarkMode: "image",
        showWatermark: true,
      }));
      setWatermarkModalOpen(true);
    } catch {
      // ignore
    } finally {
      e.target.value = "";
    }
  };

  // Team Handlers
  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim()) return;
    const nextEmp: CompanyEmployee = {
      id: `emp_${Date.now()}`,
      fullName: empName.trim(),
      role: empRole.trim() || "Doradca klienta",
      phone: empPhone.trim(),
      email: empEmail.trim(),
      signatureDataUrl: empSig,
      updatedAt: new Date().toISOString(),
    };
    const nextList = [nextEmp, ...employees];
    setEmployees(nextList);
    saveCompanyEmployees(nextList);
    setEmpName("");
    setEmpPhone("");
    setEmpEmail("");
    setEmpSig(null);
    flashBanner(`Dodano profil pracownika: ${nextEmp.fullName}`);
  };

  const handleActivateEmployee = (emp: CompanyEmployee) => {
    setActiveEmployeeId(emp.id);
    saveActiveEmployeeId(emp.id);

    // Sync active employee's signature + advisor stamp + contact info into default style & company
    const nextStyle: OfferStyle = {
      ...style,
      signatureDataUrl: emp.signatureDataUrl || style.signatureDataUrl,
      showSignatures: true,
      showStamp: true,
      stampMode: "advisor",
      stampLine1: emp.role.toUpperCase() || "DORADCA KLIENTA",
      stampLine2: emp.fullName,
      stampLine3: emp.phone ? `Tel.: ${emp.phone}` : company.contactPhone,
      stampLine4: emp.email || company.contactEmail,
    };
    setStyle(nextStyle);
    try {
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(nextStyle));
    } catch {
      // ignore
    }
    flashBanner(`Aktywny profil: ${emp.fullName} (${emp.role}) - podpis i pieczątka zsynchronizowane!`);
  };

  const handleDeleteEmployee = (id: string) => {
    const nextList = employees.filter((x) => x.id !== id);
    setEmployees(nextList);
    saveCompanyEmployees(nextList);
    if (activeEmployeeId === id) {
      setActiveEmployeeId(null);
      saveActiveEmployeeId(null);
    }
  };

  // Catalog Handlers
  const handleAddCatalogItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    const price = Number(itemNetPrice.replace(",", "."));
    const vat: number | "zw" = itemVatRate === "zw" ? "zw" : Number(itemVatRate) || 0;
    const nextList = upsertCatalogItem(
      catalog,
      {
        name: itemName,
        description: itemDesc,
        unit: itemUnit,
        netPrice: Number.isFinite(price) ? price : 0,
        vatRate: vat,
      },
      new Date().toISOString()
    );
    setCatalog(nextList);
    saveCatalogItems(nextList);
    setItemName("");
    setItemDesc("");
    setItemNetPrice("100");
    flashBanner(`Dodano do katalogu firmowego: ${itemName.trim()}`);
  };

  const handleDeleteCatalogItem = (id: string) => {
    const nextList = catalog.filter((x) => x.id !== id);
    setCatalog(nextList);
    saveCatalogItems(nextList);
  };

  const handleExportCatalogCsv = () => {
    const header = "Nazwa;Opis;Jednostka;CenaNetto;VAT";
    const rows = catalog.map((item) => {
      const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
      return [
        esc(item.name),
        esc(item.description || ""),
        esc(item.unit || "szt."),
        String(item.netPrice).replace(".", ","),
        item.vatRate === "zw" ? "zw" : String(item.vatRate),
      ].join(";");
    });
    const csv = "\uFEFF" + [header, ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CalcuPDF_Katalog_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCatalogCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return;
      const sep = lines[0].includes(";") ? ";" : ",";
      const startIdx = lines[0].toLowerCase().includes("nazwa") ? 1 : 0;
      let nextList = [...catalog];
      let added = 0;
      for (let i = startIdx; i < lines.length; i++) {
        const cols = lines[i]
          .split(sep)
          .map((c) => c.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
        const name = cols[0];
        if (!name) continue;
        const description = cols[1] || "";
        const unit = cols[2] || "szt.";
        const netPrice = Number((cols[3] || "0").replace(",", ".").replace(/\s/g, ""));
        const rawVat = (cols[4] || "23").toLowerCase().replace("%", "").trim();
        const vatRate: number | "zw" = rawVat === "zw" ? "zw" : Number(rawVat) || 0;
        nextList = upsertCatalogItem(
          nextList,
          { name, description, unit, netPrice: Number.isFinite(netPrice) ? netPrice : 0, vatRate },
          new Date().toISOString()
        );
        added++;
      }
      setCatalog(nextList);
      saveCatalogItems(nextList);
      flashBanner(`Zaimportowano ${added} pozycji z pliku CSV do katalogu firmy!`);
    } catch {
      flashBanner("Nie udało się odczytać pliku CSV.");
    }
  };

  const handleExportCompanyBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      company,
      style,
      employees,
      activeEmployeeId,
      catalog,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CalcuPDF_Konto_Firmowe_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCatalog = filterCatalogItems(catalog, catalogQuery);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] px-4 py-4 sm:px-6 sm:py-5 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)]">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <Link
            href="/"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/12 bg-white text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF2E7]"
            title={pl ? "Wróć na pulpit" : "Back to desk"}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="hidden sm:flex shrink-0 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-scenes/fox-scene-company.jpg"
              alt={
                pl
                  ? "Lisek CalcuPDF z pieczątką firmową i wzornikiem kolorów"
                  : "CalcuPDF Fox holding a company rubber stamp and brand color swatches"
              }
              width={769}
              height={984}
              decoding="async"
              className="h-[88px] w-auto object-contain mix-blend-multiply select-none pointer-events-none"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
                {pl ? "Ustawienia Konta, Firmy i Katalog Usług" : "Account, Company Settings & Catalog"}
              </h1>
              <span className="text-xs font-bold text-[#1F4E4A]">
                ·{" "}
                {cloudUser
                  ? pl
                    ? "Chmura Google (RODO)"
                    : "Google Cloud (GDPR)"
                  : pl
                    ? "Tryb lokalny (RODO)"
                    : "Local Mode (GDPR)"}
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[#4E5866]">
              {pl
                ? "Skonfiguruj raz styl, logo, profile doradców i katalog usług - wszystko automatycznie działa w Ofertach i Fakturach."
                : "Configure your brand style, logo, advisor profiles, and services catalog once - automatically synced across Quotes & Invoices."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCompanyBackup}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF2E7] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#A94D0E]" />
            {pl ? "Kopia JSON" : "JSON Backup"}
          </button>
          <button
            type="button"
            onClick={() => void handleSaveCompanyAndStyle()}
            disabled={cloudBusy}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#323A44] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5 text-[#E98636]" />
            {pl ? "Zapisz ustawienia" : "Save Settings"}
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900 shadow-xs">
          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* ROW 1: STYL FIRMY I DANE REJESTROWE */}
      <section className="space-y-5 rounded-2xl border border-[#D8D1C6] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#20252B] text-xs font-extrabold text-[#E98636]">
              1
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#20252B] sm:text-lg">
                {pl ? "Styl, Logo, Kolorystyka i Dane Rejestrowe" : "Brand Style, Logo, Colors & Company Details"}
              </h2>
              <p className="text-xs text-[#5A626C]">
                {pl ? "Wspólny wygląd dokumentów PDF i JPG (Brand Kit)" : "Shared visual identity for all A4 PDF & JPG documents"}
              </p>
            </div>
          </div>
          <Building2 className="h-5 w-5 text-[#A94D0E]" />
        </div>

        {/* Company Data Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={LABEL_CLS}>Nazwa firmy</label>
            <input
              type="text"
              value={company.companyName}
              onChange={(e) => setCompany({ ...company, companyName: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Podtytuł / branża firmy</label>
            <input
              type="text"
              value={company.companySubtitle}
              onChange={(e) => setCompany({ ...company, companySubtitle: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>NIP firmy</label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={company.companyNip}
                onChange={(e) => setCompany({ ...company, companyNip: e.target.value })}
                placeholder="np. 123-456-78-90"
                className={`${INPUT_CLS} font-mono`}
              />
              <button
                type="button"
                onClick={() => void handleLookupNip()}
                disabled={mfLoading}
                className="inline-flex h-[42px] shrink-0 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-950 hover:bg-amber-100 cursor-pointer"
              >
                {mfLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <SearchCheck className="h-3.5 w-3.5 text-amber-700" />
                )}
                <span>MF</span>
              </button>
            </div>
            {mfNotice && <p className="mt-1 text-[11px] font-semibold text-emerald-700">{mfNotice}</p>}
          </div>
          <div>
            <label className={LABEL_CLS}>Adres siedziby</label>
            <input
              type="text"
              value={company.contactAddress}
              onChange={(e) => setCompany({ ...company, contactAddress: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Telefon firmowy</label>
            <input
              type="text"
              value={company.contactPhone}
              onChange={(e) => setCompany({ ...company, contactPhone: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>E-mail firmowy</label>
            <input
              type="email"
              value={company.contactEmail}
              onChange={(e) => setCompany({ ...company, contactEmail: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
        </div>

        {/* Visual Identity: Palette + Logo + Watermark */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 lg:grid-cols-3">
          {/* 5 Business Palettes */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
              <Palette className="h-3.5 w-3.5 text-indigo-600" />
              Kolor firmowy dokumentów
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {STYLE_PALETTES.map((p) => {
                const active = style.paletteId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setStyle((prev) => ({
                        ...prev,
                        paletteId: p.id,
                        accentColor: p.accentColor,
                        accentDark: p.accentDark,
                        badgeBg: p.badgeBg,
                        badgeText: p.badgeText,
                      }))
                    }
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "border-indigo-500 bg-white text-slate-950 shadow-2xs ring-1 ring-indigo-300"
                        : "border-slate-200 bg-white/70 text-slate-700 hover:bg-white"
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: p.accentColor }}
                    />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Logo Upload */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 flex flex-col justify-between">
            <div>
              <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Logo firmy (PNG / JPG / SVG)
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
                  {style.logoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={style.logoDataUrl}
                      alt="Logo firmy"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs font-bold text-slate-400">
                      {pl ? "Brak" : "None"}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleLogoUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {pl ? "Wgraj logo" : "Upload logo"}
                  </button>
                  {style.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setStyle((prev) => ({ ...prev, logoDataUrl: null }))}
                      className="block text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      {pl ? "Usuń logo" : "Remove logo"}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              {pl
                ? "Automatycznie kompresowane do lekkiego formatu dla błyskawicznego generowania PDF."
                : "Automatically compressed to a lightweight format for instant PDF generation."}
            </p>
          </div>

          {/* Watermark */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                {pl ? "Znak wodny na tle A4" : "A4 Background Watermark"}
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showWatermark}
                  onChange={(e) => setStyle((prev) => ({ ...prev, showWatermark: e.target.checked }))}
                  className="rounded accent-indigo-600"
                />
                {pl ? "Włączony" : "Enabled"}
              </label>
            </div>

            {/* Mode Switcher: Text vs Image File */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setStyle((prev) => ({ ...prev, watermarkMode: "text" }))}
                className={`rounded-md py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  style.watermarkMode !== "image"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {pl ? "Tekst" : "Text"}
              </button>
              <button
                type="button"
                onClick={() => setStyle((prev) => ({ ...prev, watermarkMode: "image" }))}
                className={`rounded-md py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  style.watermarkMode === "image"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {pl ? "Plik / Grafika" : "Image File"}
              </button>
            </div>

            {style.watermarkMode === "image" ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                  {style.watermarkImageDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={style.watermarkImageDataUrl}
                      alt={pl ? "Znak wodny" : "Watermark"}
                      className="max-h-full max-w-full object-contain opacity-65"
                    />
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-400">
                      {pl ? "Brak" : "None"}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <input
                    ref={watermarkInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void handleWatermarkImageUpload(e)}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => watermarkInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {pl ? "Wgraj plik znaku" : "Upload image"}
                    </button>
                    {style.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setStyle((prev) => ({
                            ...prev,
                            watermarkImageDataUrl: prev.logoDataUrl,
                            watermarkMode: "image",
                            showWatermark: true,
                          }));
                          setWatermarkModalOpen(true);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {pl ? "Użyj logo firmy" : "Use company logo"}
                      </button>
                    )}
                  </div>
                  {style.watermarkImageDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setStyle((prev) => ({ ...prev, watermarkImageDataUrl: null }))
                      }
                      className="block text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      {pl ? "Usuń plik znaku" : "Remove image"}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <label className={LABEL_CLS}>
                  {pl ? "Napis znaku wodnego" : "Watermark text"}
                </label>
                <input
                  type="text"
                  value={style.watermarkText}
                  onChange={(e) => setStyle((prev) => ({ ...prev, watermarkText: e.target.value }))}
                  placeholder="np. NAZWA FIRMY / OFERTA"
                  className={INPUT_CLS}
                />
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-600">
                  <span>{pl ? "Przezroczystość znaku" : "Opacity"}</span>
                  <span className="tabular-nums">{Math.round((style.watermarkOpacity ?? 0.08) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.3}
                  step={0.01}
                  value={style.watermarkOpacity ?? 0.08}
                  onChange={(e) =>
                    setStyle((prev) => ({
                      ...prev,
                      watermarkOpacity: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-600">
                  <span>{pl ? "Rozmiar znaku" : "Scale"}</span>
                  <span className="tabular-nums">{Math.round((style.watermarkScale ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={10}
                  step={0.1}
                  value={style.watermarkScale ?? 1}
                  onChange={(e) =>
                    setStyle((prev) => ({
                      ...prev,
                      watermarkScale: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-bold text-slate-600">
                  {pl ? "Pozycja na stronie A4" : "Position on A4"}
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      { id: "center", pl: "Środek", en: "Center" },
                      { id: "right", pl: "Prawy bok", en: "Right" },
                      { id: "left", pl: "Lewy bok", en: "Left" },
                      { id: "bottom-right", pl: "Prawy dół", en: "Bottom right" },
                    ] as const
                  ).map((pos) => {
                    const active = (style.watermarkPosition || "right") === pos.id;
                    return (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() =>
                          setStyle((prev) => ({
                            ...prev,
                            watermarkPosition: pos.id,
                          }))
                        }
                        className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {pl ? pos.pl : pos.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStyle((prev) => ({ ...prev, showWatermark: true }));
                  setWatermarkModalOpen(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-amber-600 cursor-pointer"
              >
                <Move className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {pl
                    ? "Podgląd na przykładowej ofercie A4 (Przeciągnij i obróć)"
                    : "Interactive A4 Offer Preview (Drag & Rotate)"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Auto-Apply Default Style, Company Data & Employee Signatures */}
        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/35 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-950">
                {pl
                  ? "Domyślny styl, dane firmy i podpisy - gdzie stosować automatycznie?"
                  : "Default style, company data & signatures - auto-apply targets"}
              </h3>
              <p className="text-[11px] text-slate-600">
                {pl
                  ? "Zaznacz, w których dokumentach mają się automatycznie podstawiać dane Twojej firmy, styl oraz podpis aktywnego pracownika."
                  : "Choose which documents automatically inherit your company details, style, and active employee signature."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next: CompanyAutoApplyPrefs = {
                    applyCompanyTo: {
                      offers: true,
                      invoices: true,
                      protocols: true,
                      contracts: true,
                      emails: true,
                    },
                    applyEmployeeSigTo: {
                      offers: true,
                      invoices: true,
                      protocols: true,
                      emails: true,
                    },
                  };
                  setAutoApplyPrefs(next);
                  saveCompanyAutoApplyPrefs(next);
                }}
                className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                {pl ? "Zaznacz wszystko" : "Select all"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next: CompanyAutoApplyPrefs = {
                    applyCompanyTo: {
                      offers: true,
                      invoices: true,
                      protocols: false,
                      contracts: false,
                      emails: true,
                    },
                    applyEmployeeSigTo: {
                      offers: true,
                      invoices: true,
                      protocols: false,
                      emails: true,
                    },
                  };
                  setAutoApplyPrefs(next);
                  saveCompanyAutoApplyPrefs(next);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {pl ? "Tylko oferty, faktury i maile" : "Quotes, invoices & emails"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Company & Style targets */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800">
                {pl ? "Używaj danych firmy i stylu w:" : "Apply company data & style to:"}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
                {(
                  [
                    { key: "offers", pl: "Oferty handlowe", en: "Quotes / Offers" },
                    { key: "invoices", pl: "Faktury VAT / Proforma", en: "Invoices" },
                    { key: "protocols", pl: "Protokoły odbioru", en: "Protocols" },
                    { key: "contracts", pl: "Umowy i pisma A4", en: "Contracts" },
                    { key: "emails", pl: "Szablony e-mail", en: "Email templates" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-indigo-50/50 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={autoApplyPrefs.applyCompanyTo[item.key]}
                      onChange={(e) => {
                        const next: CompanyAutoApplyPrefs = {
                          ...autoApplyPrefs,
                          applyCompanyTo: {
                            ...autoApplyPrefs.applyCompanyTo,
                            [item.key]: e.target.checked,
                          },
                        };
                        setAutoApplyPrefs(next);
                        saveCompanyAutoApplyPrefs(next);
                      }}
                      className="h-3.5 w-3.5 rounded accent-indigo-600"
                    />
                    <span>{pl ? item.pl : item.en}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Employee signature targets */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-800">
                {pl ? "Używaj podpisu i pieczątki pracownika w:" : "Apply employee signature & stamp to:"}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
                {(
                  [
                    { key: "offers", pl: "Oferty handlowe", en: "Quotes / Offers" },
                    { key: "invoices", pl: "Faktury i rachunki", en: "Invoices" },
                    { key: "protocols", pl: "Protokoły odbioru", en: "Protocols" },
                    { key: "emails", pl: "Stopka e-maila", en: "Email signature" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-sky-50/50 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={autoApplyPrefs.applyEmployeeSigTo[item.key]}
                      onChange={(e) => {
                        const next: CompanyAutoApplyPrefs = {
                          ...autoApplyPrefs,
                          applyEmployeeSigTo: {
                            ...autoApplyPrefs.applyEmployeeSigTo,
                            [item.key]: e.target.checked,
                          },
                        };
                        setAutoApplyPrefs(next);
                        saveCompanyAutoApplyPrefs(next);
                      }}
                      className="h-3.5 w-3.5 rounded accent-sky-600"
                    />
                    <span>{pl ? item.pl : item.en}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 2: ZESPÓŁ I PROFILE PRACOWNIKÓW */}
      <section className="space-y-5 rounded-2xl border border-[#D8D1C6] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F4E4A] text-xs font-extrabold text-white">
              2
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#20252B] sm:text-lg">
                {pl ? "Osoby pracujące w firmie (Profile Doradców i Handlowców)" : "Team & Advisor Profiles (Individual Signatures)"}
              </h2>
              <p className="text-xs text-[#5A626C]">
                {pl
                  ? "Każdy pracownik wybiera swój profil (np. Doradca Bogdan) - jego imię, kontakt i podpis automatycznie wskakują na ofertę."
                  : "Each team member picks their profile - their name, contact details, and handwritten signature sync straight to Quotes & Invoices."}
              </p>
            </div>
          </div>
          <Users className="h-5 w-5 text-[#1F4E4A]" />
        </div>

        {/* Active Employees List */}
        {employees.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {employees.map((emp) => {
              const isActive = activeEmployeeId === emp.id;
              return (
                <div
                  key={emp.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                    isActive
                      ? "border-sky-500 bg-sky-50/50 ring-1 ring-sky-300"
                      : "border-slate-200 bg-slate-50/40"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-slate-950">{emp.fullName}</div>
                        <div className="text-xs font-semibold text-sky-700">{emp.role}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEmployee(emp.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="Usuń profil"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 space-y-0.5 text-xs text-slate-600">
                      {emp.phone && <div>Tel.: {emp.phone}</div>}
                      {emp.email && <div>E-mail: {emp.email}</div>}
                    </div>
                    {emp.signatureDataUrl && (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-white p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={emp.signatureDataUrl}
                          alt={`Podpis ${emp.fullName}`}
                          className="h-10 max-w-full object-contain"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleActivateEmployee(emp)}
                    className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      isActive
                        ? "bg-sky-600 text-white"
                        : "border border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:text-sky-800"
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {isActive ? "Aktywny profil (zalogowany)" : "Wybierz ten profil"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Employee Form */}
        <form
          onSubmit={handleAddEmployee}
          className="rounded-xl border border-sky-200/70 bg-sky-50/30 p-4 space-y-3"
        >
          <div className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
            + Dodaj nowego pracownika / doradcę
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={LABEL_CLS}>Imię i nazwisko</label>
              <input
                type="text"
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="np. Bogdan Kowalski"
                className={INPUT_CLS}
                required
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Stanowisko / Rola</label>
              <input
                type="text"
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                placeholder="np. Doradca klienta"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Telefon bezpośredni</label>
              <input
                type="text"
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="+48 600 000 000"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>E-mail służbowy</label>
              <input
                type="email"
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
                placeholder="bogdan@firma.pl"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className={LABEL_CLS}>Własny podpis odręczny pracownika (opcjonalnie)</label>
              <SignaturePad value={empSig} onChange={setEmpSig} />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-5 text-xs font-bold text-white shadow-xs hover:bg-sky-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Dodaj pracownika
            </button>
          </div>
        </form>
      </section>

      {/* ROW 3: FIRMOWY KATALOG TOWARÓW I USŁUG */}
      <section className="space-y-5 rounded-2xl border border-[#D8D1C6] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#A94D0E] text-xs font-extrabold text-white">
              3
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#20252B] sm:text-lg">
                {pl ? `Katalog Towarów i Usług (${catalog.length})` : `Services & Products Catalog (${catalog.length})`}
              </h2>
              <p className="text-xs text-[#5A626C]">
                {pl
                  ? "Zapisz tutaj swoje stałe usługi i cennik - w Generatorze Ofert i Faktur wstawisz je 1 kliknięciem („Z katalogu”)."
                  : "Save your recurring services & prices here - insert them in 1 click inside Quote & Invoice Generators."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleImportCatalogCsv(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Importuj CSV
            </button>
            <button
              type="button"
              onClick={handleExportCatalogCsv}
              disabled={catalog.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Eksportuj CSV
            </button>
          </div>
        </div>

        {/* Add Catalog Item Form */}
        <form
          onSubmit={handleAddCatalogItem}
          className="rounded-xl border border-emerald-200/70 bg-emerald-50/30 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className={LABEL_CLS}>Nazwa usługi / towaru</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="np. Układanie płytek gresowych 60×60"
                className={INPUT_CLS}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Jednostka</label>
              <input
                type="text"
                value={itemUnit}
                onChange={(e) => setItemUnit(e.target.value)}
                placeholder="m² / szt. / kpl."
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-3">
              <label className={LABEL_CLS}>Cena netto (PLN)</label>
              <input
                type="text"
                inputMode="decimal"
                value={itemNetPrice}
                onChange={(e) => setItemNetPrice(e.target.value)}
                className={`${INPUT_CLS} tabular-nums`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>VAT (%)</label>
              <select
                value={itemVatRate}
                onChange={(e) => setItemVatRate(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="23">23%</option>
                <option value="8">8%</option>
                <option value="5">5%</option>
                <option value="0">0%</option>
                <option value="zw">zw.</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <label className={LABEL_CLS}>Krótki opis na dokument (opcjonalnie)</label>
              <input
                type="text"
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                placeholder="np. Montaż na klej elastyczny C2TE S1, fugowanie"
                className={INPUT_CLS}
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Dodaj do katalogu
            </button>
          </div>
        </form>

        {/* Catalog List */}
        {catalog.length > 0 && (
          <div className="space-y-3">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Szukaj w katalogu firmy..."
                className={`${INPUT_CLS} pl-9`}
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCatalog.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-950">{item.name}</div>
                    {item.description && (
                      <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {item.description}
                      </div>
                    )}
                    <div className="mt-1.5 text-xs font-bold text-emerald-700 tabular-nums">
                      {item.netPrice.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł netto / {item.unit} · VAT {item.vatRate === "zw" ? "zw." : `${item.vatRate}%`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCatalogItem(item.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer shrink-0"
                    title="Usuń z katalogu"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ROW 4: CLOUD STORAGE QUOTA METER & RODO CARD (AMBER) */}
      {(() => {
        const logoBytes = style.logoDataUrl ? style.logoDataUrl.length : 0;
        const sigBytes =
          (style.signatureDataUrl ? style.signatureDataUrl.length : 0) +
          employees.reduce((s, e) => s + (e.signatureDataUrl ? e.signatureDataUrl.length : 0), 0);
        const catalogBytes = JSON.stringify(catalog).length;
        const metaBytes = JSON.stringify(company).length + JSON.stringify(employees).length;
        const totalBytes = logoBytes + sigBytes + catalogBytes + metaBytes;
        const quotaBytes = 10 * 1024 * 1024; // 10 MB Standard Cloud Quota
        const usedPct = Math.min(100, Math.max(1, Math.round((totalBytes / quotaBytes) * 100)));
        const fmtSize = (b: number) =>
          b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

        return (
          <section className="space-y-4 rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2E7] text-[#A94D0E]">
                  <Cloud className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-[#20252B] sm:text-base">
                    Miejsce Twojej Firmy (Chmura Ustawień + Dokumenty Lokalne)
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#1F4E4A]/20 bg-[#DCE8E6] px-2 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]">
                      <ShieldCheck className="h-3 w-3 text-[#1F4E4A]" /> Zgodne z RODO (UE)
                    </span>
                  </h3>
                  <p className="mt-0.5 max-w-2xl text-xs text-[#5A626C]">
                    Logo, pieczątki, podpisy pracowników i katalog usług synchronizowane są na życzenie w europejskiej bazie Google Cloud Firestore (region eur3 - EOG). W trybie gościa szkice PDF pozostają lokalnie w przeglądarce.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {cloudUser && (
                  <>
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleDeleteCloudData()}
                      className="rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                    >
                      Usuń dane z chmury (RODO)
                    </button>
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleDeleteFullAccount()}
                      className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      Usuń konto i dane (Art. 17)
                    </button>
                  </>
                )}
                <Link
                  href="/generator-ofert"
                  className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 transition-colors"
                >
                  Otwórz Generator Ofert →
                </Link>
              </div>
            </div>

            {/* Quota Progress Bar */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800">
                  Zajęte miejsce pakietu firmy:{" "}
                  <span className="text-indigo-700 tabular-nums">{fmtSize(totalBytes)}</span>{" "}
                  <span className="text-slate-400 font-medium">/ 10 MB (Plan Standardowy)</span>
                </span>
                <span className="font-extrabold text-emerald-700 tabular-nums">
                  {usedPct}% wykorzystane
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${usedPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-500 tabular-nums">
                <span>Logo: <strong className="text-slate-700">{fmtSize(logoBytes)}</strong></span>
                <span>Podpisy zespołu: <strong className="text-slate-700">{fmtSize(sigBytes)}</strong></span>
                <span>Katalog ({catalog.length} poz.): <strong className="text-slate-700">{fmtSize(catalogBytes)}</strong></span>
              </div>
            </div>
          </section>
        );
      })()}
      <WatermarkConstructorModal
        open={watermarkModalOpen}
        data={{
          ...DEFAULT_OFFER_DATA,
          companyName: company.companyName || DEFAULT_OFFER_DATA.companyName,
          companyNip: company.companyNip || DEFAULT_OFFER_DATA.companyNip,
          companySubtitle: company.companySubtitle || DEFAULT_OFFER_DATA.companySubtitle,
          contactAddress: company.contactAddress || DEFAULT_OFFER_DATA.contactAddress,
          contactPhone: company.contactPhone || DEFAULT_OFFER_DATA.contactPhone,
          contactEmail: company.contactEmail || DEFAULT_OFFER_DATA.contactEmail,
        }}
        style={style}
        onChange={(next) => setStyle(next)}
        onClose={() => setWatermarkModalOpen(false)}
      />
    </div>
  );
}
