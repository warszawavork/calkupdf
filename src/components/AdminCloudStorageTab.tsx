"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  HardDrive,
  Laptop,
  RefreshCw,
} from "lucide-react";
import {
  AppAccessSettings,
  CloudCollectionStorageSummary,
  CloudCompanySummary,
  FIRESTORE_DOC_SAFE_LIMIT_BYTES,
  FIRESTORE_SPARK_QUOTA_BYTES,
  PrivateConfiguratorRule,
} from "@/lib/adminConfig";
import {
  CloudCompanyPayload,
  collectLocalCompanySnapshot,
  pullCompanyFromCloud,
  pushCompanyToCloud,
} from "@/lib/cloudSync";

interface AdminCloudStorageTabProps {
  adminUid: string;
  adminEmail: string;
  companies: CloudCompanySummary[];
  configs: PrivateConfiguratorRule[];
  accessSettings: AppAccessSettings;
  storageSummary: CloudCollectionStorageSummary;
  syncMode: "live" | "connecting" | "error";
  lastSyncAt: string | null;
  onSelectCompany: (company: CloudCompanySummary) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onForceRefresh: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string): string {
  if (!iso) return "—";
  return iso.slice(0, 19).replace("T", " ");
}

export function AdminCloudStorageTab({
  adminUid,
  adminEmail,
  companies,
  configs,
  accessSettings,
  storageSummary,
  syncMode,
  lastSyncAt,
  onSelectCompany,
  onNotice,
  onError,
  onForceRefresh,
}: AdminCloudStorageTabProps) {
  const [localSnapshot, setLocalSnapshot] = useState<CloudCompanyPayload | null>(null);
  const [syncingAction, setSyncingAction] = useState<"push" | "pull" | null>(null);

  const readLocal = useCallback(() => {
    try {
      setLocalSnapshot(collectLocalCompanySnapshot());
    } catch {
      setLocalSnapshot(null);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(readLocal, 0);
    return () => window.clearTimeout(t);
  }, [readLocal]);

  const adminCloudCompany = useMemo(
    () => companies.find((c) => c.uid === adminUid) ?? null,
    [companies, adminUid]
  );

  const sortedBySize = useMemo(
    () => [...companies].sort((a, b) => b.approxBytes - a.approxBytes),
    [companies]
  );

  const largestCompany = sortedBySize[0] ?? null;
  const freeBytes = Math.max(0, FIRESTORE_SPARK_QUOTA_BYTES - storageSummary.totalBytes);
  const quotaPct = Math.min(100, (storageSummary.totalBytes / FIRESTORE_SPARK_QUOTA_BYTES) * 100);

  const categories = useMemo(() => {
    const total = Math.max(1, storageSummary.totalBytes);
    const items = [
      {
        id: "company",
        label: "Dane firm i logo (company)",
        bytes: storageSummary.breakdown.companyAndProfileBytes,
        color: "bg-emerald-600",
        text: "text-emerald-700",
      },
      {
        id: "style",
        label: "Aktywny styl / Brand Kit (style)",
        bytes: storageSummary.breakdown.styleBytes,
        color: "bg-amber-500",
        text: "text-amber-700",
      },
      {
        id: "savedStyles",
        label: "Zapisane style ofert (savedStyles)",
        bytes: storageSummary.breakdown.savedStylesBytes,
        color: "bg-orange-500",
        text: "text-orange-700",
      },
      {
        id: "employees",
        label: "Doradcy i podpisy (employees)",
        bytes: storageSummary.breakdown.employeesBytes,
        color: "bg-sky-600",
        text: "text-sky-700",
      },
      {
        id: "catalog",
        label: "Katalog usług i towarów (catalog)",
        bytes: storageSummary.breakdown.catalogBytes,
        color: "bg-indigo-600",
        text: "text-indigo-700",
      },
      {
        id: "configurators",
        label: "Zamknięte konfiguratory (private_configurators)",
        bytes: storageSummary.breakdown.configuratorsBytes,
        color: "bg-violet-600",
        text: "text-violet-700",
      },
      {
        id: "settings",
        label: "Ustawienia dostępu i metadane (app_settings + meta)",
        bytes: storageSummary.breakdown.settingsAndMetaBytes,
        color: "bg-slate-600",
        text: "text-slate-700",
      },
    ];
    return items.map((item) => ({
      ...item,
      pct: storageSummary.totalBytes > 0 ? (item.bytes / total) * 100 : 0,
    }));
  }, [storageSummary]);

  const collections = useMemo(() => {
    const total = Math.max(1, storageSummary.totalBytes);
    return [
      {
        name: "companies",
        label: "Profile firm",
        docs: storageSummary.companiesCount,
        bytes: storageSummary.companiesBytes,
        pct: storageSummary.totalBytes > 0 ? (storageSummary.companiesBytes / total) * 100 : 0,
        border: "border-l-emerald-600",
      },
      {
        name: "private_configurators",
        label: "Zamknięte konfiguratory",
        docs: storageSummary.configuratorsCount,
        bytes: storageSummary.configuratorsBytes,
        pct:
          storageSummary.totalBytes > 0
            ? (storageSummary.configuratorsBytes / total) * 100
            : 0,
        border: "border-l-indigo-600",
      },
      {
        name: "app_settings",
        label: "Ustawienia systemowe",
        docs: storageSummary.settingsCount,
        bytes: storageSummary.settingsBytes,
        pct: storageSummary.totalBytes > 0 ? (storageSummary.settingsBytes / total) * 100 : 0,
        border: "border-l-amber-500",
      },
    ];
  }, [storageSummary]);

  const handlePushLocalToCloud = async () => {
    setSyncingAction("push");
    try {
      const res = await pushCompanyToCloud(adminUid, { force: true });
      readLocal();
      onNotice(
        `Wysłano Twój lokalny profil (${formatBytes(res.bytes)}) do chmury Firebase!`
      );
      await onForceRefresh();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : "Nie udało się wysłać danych lokalnych do chmury."
      );
    } finally {
      setSyncingAction(null);
    }
  };

  const handlePullCloudToLocal = async () => {
    setSyncingAction("pull");
    try {
      const res = await pullCompanyFromCloud(adminUid, { force: true });
      readLocal();
      if (!res) {
        onNotice("W chmurze nie ma jeszcze profilu zapisanego dla Twojego UID.");
      } else {
        onNotice(
          `Pobrano profil z chmury (${formatBytes(res.approxBytes)}) do tej przeglądarki!`
        );
      }
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : "Nie udało się pobrać danych z chmury Firebase."
      );
    } finally {
      setSyncingAction(null);
    }
  };

  const handleExportReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      project: "calcupdf-d0a22",
      plan: "Firebase Spark ($0/mies., 1 GiB Firestore)",
      adminEmail,
      syncMode,
      lastSyncAt,
      globalLockEnabled: accessSettings.configuratorsLocked,
      totals: {
        usedBytes: storageSummary.totalBytes,
        usedFormatted: formatBytes(storageSummary.totalBytes),
        quotaBytes: FIRESTORE_SPARK_QUOTA_BYTES,
        freeBytes,
        quotaPercent: Number(quotaPct.toFixed(6)),
        totalDocs: storageSummary.totalDocs,
      },
      collections,
      breakdownBytes: storageSummary.breakdown,
      companies: sortedBySize.map((c) => ({
        uid: c.uid,
        companyName: c.companyName,
        companyNip: c.companyNip,
        employeesCount: c.employeesCount,
        catalogCount: c.catalogCount,
        savedStylesCount: c.savedStylesCount,
        approxBytes: c.approxBytes,
        storageBreakdown: c.storage,
        updatedAt: c.updatedAt,
      })),
      privateConfiguratorsCount: configs.length,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf-cloud-storage-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotice("Pobrano raport pamięci chmury Firebase (JSON).");
  };

  const localEmployeesCount = Array.isArray(localSnapshot?.employees)
    ? localSnapshot.employees.length
    : 0;
  const localCatalogCount = Array.isArray(localSnapshot?.catalog)
    ? localSnapshot.catalog.length
    : 0;
  const localStylesCount = Array.isArray(localSnapshot?.savedStyles)
    ? localSnapshot.savedStyles.length
    : 0;
  const localDocsCount = localSnapshot?.workspaceDocuments
    ? Object.keys(localSnapshot.workspaceDocuments).length
    : 0;

  return (
    <div className="space-y-5">
      {/* LIVE QUOTA SUMMARY */}
      <section className="rounded-2xl border border-slate-200 border-l-4 border-l-violet-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base sm:text-lg font-extrabold text-slate-950">
              <HardDrive className="h-5 w-5 text-violet-600" />
              Pamięć i zużycie chmury Firebase (Spark 1 GiB)
            </h2>
            <p className="text-xs text-slate-500">
              Dane zsynchronizowane na żywo z kolekcji Firestore projektu{" "}
              <code className="font-mono font-bold text-slate-700">calcupdf-d0a22</code>{" "}
              {lastSyncAt ? `· ostatnia synchronizacja: ${formatDateTime(lastSyncAt)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
                syncMode === "live"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : syncMode === "connecting"
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  syncMode === "live"
                    ? "bg-emerald-500"
                    : syncMode === "connecting"
                      ? "bg-amber-500 animate-pulse"
                      : "bg-rose-500"
                }`}
              />
              {syncMode === "live"
                ? "Synchronizacja na żywo (onSnapshot)"
                : syncMode === "connecting"
                  ? "Łączenie z Firebase..."
                  : "Błąd synchronizacji"}
            </span>
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Eksportuj raport JSON
            </button>
          </div>
        </div>

        {/* 4 quota KPIs */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
            <div className="text-[11px] font-bold uppercase text-violet-700">Zajęte w chmurze</div>
            <div className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-950 tabular-nums">
              {formatBytes(storageSummary.totalBytes)}
            </div>
            <div className="text-[11px] text-slate-600">
              {quotaPct.toFixed(4)}% z 1 024 MB (1 GiB)
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
            <div className="text-[11px] font-bold uppercase text-emerald-700">Wolne miejsce</div>
            <div className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-950 tabular-nums">
              {formatBytes(freeBytes)}
            </div>
            <div className="text-[11px] text-slate-600">Plan Firebase Spark (1 GiB)</div>
          </div>

          <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5">
            <div className="text-[11px] font-bold uppercase text-sky-700">Dokumenty łącznie</div>
            <div className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-950 tabular-nums">
              {storageSummary.totalDocs}
            </div>
            <div className="text-[11px] text-slate-600">
              Śr. {formatBytes(storageSummary.totalDocs > 0 ? storageSummary.totalBytes / storageSummary.totalDocs : 0)} / dok.
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
            <div className="text-[11px] font-bold uppercase text-amber-800">Największa firma</div>
            <div className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-950 tabular-nums">
              {largestCompany ? formatBytes(largestCompany.approxBytes) : "0 KB"}
            </div>
            <div className="truncate text-[11px] text-slate-600">
              {largestCompany
                ? `${largestCompany.companyName} (limit 900 KB)`
                : "Brak zapisanych firm"}
            </div>
          </div>
        </div>

        {/* Overall Quota Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Wykorzystanie limitu Firestore Spark (1 GiB)</span>
            <span className="tabular-nums font-bold text-slate-900">
              {formatBytes(storageSummary.totalBytes)} / 1 024 MB
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all duration-500"
              style={{
                width: `${Math.max(storageSummary.totalBytes > 0 ? 1.5 : 0, quotaPct)}%`,
              }}
            />
          </div>
        </div>

        {/* Firestore Spark limits strip */}
        <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-slate-600">
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            Limit dokumentu firmy: <strong className="text-slate-900">900 KB</strong> (zabezp. przed 1 MiB)
          </span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            Limit odczytów: <strong className="text-slate-900">50 000 / dzień</strong>
          </span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            Limit zapisów: <strong className="text-slate-900">20 000 / dzień</strong>
          </span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            Obrazy (logo/podpisy): <strong className="text-slate-900">Base64 w Firestore</strong>
          </span>
        </div>
      </section>

      {/* COLLECTIONS + CATEGORY BREAKDOWN */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
            <Database className="h-4 w-4 text-slate-700" />
            Kolekcje w Firestore
          </h3>
          <div className="space-y-2.5">
            {collections.map((col) => (
              <div
                key={col.name}
                className={`rounded-xl border border-slate-200 border-l-4 ${col.border} bg-slate-50/60 p-3.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-slate-950">{col.label}</div>
                    <code className="font-mono text-[10.5px] text-slate-500">{col.name}</code>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold text-slate-950 tabular-nums">
                      {formatBytes(col.bytes)}
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-500 tabular-nums">
                      {col.docs} dok. · {col.pct.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3.5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
            <Cloud className="h-4 w-4 text-violet-600" />
            Co dokładnie zajmuje miejsce w chmurze?
          </h3>
          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800 truncate">{cat.label}</span>
                  <span className="shrink-0 tabular-nums">
                    <strong className={cat.text}>{formatBytes(cat.bytes)}</strong>{" "}
                    <span className="text-slate-400">({cat.pct.toFixed(1)}%)</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${cat.color} transition-all duration-500`}
                    style={{ width: `${Math.max(cat.bytes > 0 ? 1.5 : 0, cat.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* LOCAL BROWSER <-> CLOUD SYNC FOR ADMIN */}
      <section className="rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-950">
              Synchronizacja Twojego konta: Przeglądarka ↔ Chmura Firebase
            </h3>
            <p className="text-xs text-slate-500">
              Porównuje dane zapisane lokalnie na tym urządzeniu z Twoim dokumentem{" "}
              <code className="font-mono">companies/{adminUid.slice(0, 12)}…</code> w Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={readLocal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Przelicz lokalne
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Local card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Laptop className="h-4 w-4 text-sky-600" />
                Ta przeglądarka (localStorage)
              </span>
              <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-extrabold text-slate-900 tabular-nums">
                {formatBytes(localSnapshot?.approxBytes ?? 0)}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">{localEmployeesCount}</div>
                <div className="text-slate-500">Doradcy</div>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">{localCatalogCount}</div>
                <div className="text-slate-500">Katalog</div>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">{localStylesCount}</div>
                <div className="text-slate-500">Style</div>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">{localDocsCount}</div>
                <div className="text-slate-500">Biurko/Dok.</div>
              </div>
            </div>
          </div>

          {/* Cloud card */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Cloud className="h-4 w-4 text-emerald-600" />
                Chmura Firebase (Twój profil)
              </span>
              <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-xs font-extrabold text-emerald-900 tabular-nums">
                {adminCloudCompany ? formatBytes(adminCloudCompany.approxBytes) : "Brak w chmurze"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded-lg bg-white border border-emerald-200/70 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">
                  {adminCloudCompany?.employeesCount ?? 0}
                </div>
                <div className="text-slate-500">Doradcy</div>
              </div>
              <div className="rounded-lg bg-white border border-emerald-200/70 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">
                  {adminCloudCompany?.catalogCount ?? 0}
                </div>
                <div className="text-slate-500">Katalog</div>
              </div>
              <div className="rounded-lg bg-white border border-emerald-200/70 p-2">
                <div className="font-extrabold text-slate-950 tabular-nums">
                  {adminCloudCompany?.savedStylesCount ?? 0}
                </div>
                <div className="text-slate-500">Style</div>
              </div>
            </div>
            {adminCloudCompany?.updatedAt && (
              <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                Zapis w chmurze: {formatDateTime(adminCloudCompany.updatedAt)}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={syncingAction !== null}
            onClick={() => void handlePushLocalToCloud()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-amber-600 disabled:opacity-60 cursor-pointer"
          >
            {syncingAction === "push" ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <CloudUpload className="h-4 w-4 text-amber-400" />
            )}
            Wyślij lokalne → Chmura
          </button>
          <button
            type="button"
            disabled={syncingAction !== null || !adminCloudCompany}
            onClick={() => void handlePullCloudToLocal()}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
          >
            {syncingAction === "pull" ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <CloudDownload className="h-4 w-4 text-emerald-700" />
            )}
            Pobierz z Chmury → Lokalnie
          </button>
        </div>
      </section>

      {/* PER-COMPANY STORAGE USAGE (900 KB LIMIT) */}
      <section className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-950">
            Zużycie pamięci per firma (bezpieczny limit 900 KB / dokument)
          </h3>
          <p className="text-xs text-slate-500">
            Firestore pozwala na maks. 1 MiB na 1 dokument firmy. Gdy firma przekracza 70% limitu,
            warto zmniejszyć rozdzielczość logo lub podpisów.
          </p>
        </div>

        {sortedBySize.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
            Brak zsynchronizowanych firm w chmurze.
          </div>
        ) : (
          <div className="space-y-3">
            {sortedBySize.map((c) => {
              const docPct = Math.min(100, (c.approxBytes / FIRESTORE_DOC_SAFE_LIMIT_BYTES) * 100);
              const barCls =
                docPct >= 80
                  ? "bg-rose-500"
                  : docPct >= 50
                    ? "bg-amber-500"
                    : "bg-emerald-500";
              return (
                <div
                  key={c.uid}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-950">
                          {c.companyName}
                        </span>
                        {c.uid === adminUid && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            Twój profil
                          </span>
                        )}
                        {docPct >= 70 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            <AlertTriangle className="h-3 w-3" />
                            Blisko limitu 900 KB
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        NIP: {c.companyNip} · Ostatni zapis: {formatDateTime(c.updatedAt)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <div className="text-sm font-extrabold text-slate-950 tabular-nums">
                          {formatBytes(c.approxBytes)}
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-500 tabular-nums">
                          {docPct.toFixed(1)}% z 900 KB
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectCompany(c)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-900 hover:text-white cursor-pointer"
                      >
                        Szczegóły
                      </button>
                    </div>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full ${barCls} transition-all`}
                      style={{ width: `${Math.max(c.approxBytes > 0 ? 1.5 : 0, docPct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
                      Profil/Logo: <strong>{formatBytes(c.storage.companyBytes)}</strong>
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
                      Styl: <strong>{formatBytes(c.storage.styleBytes)}</strong>
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
                      Style ({c.savedStylesCount}):{" "}
                      <strong>{formatBytes(c.storage.savedStylesBytes)}</strong>
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
                      Doradcy/Podpisy ({c.employeesCount}):{" "}
                      <strong>{formatBytes(c.storage.employeesBytes)}</strong>
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
                      Katalog ({c.catalogCount}):{" "}
                      <strong>{formatBytes(c.storage.catalogBytes)}</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
