"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { User } from "firebase/auth";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  Check,
  Copy,
  Database,
  ExternalLink,
  Eye,
  FileCode2,
  HardDrive,
  History,
  Inbox,
  LayoutDashboard,
  Lock,
  LockOpen,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  clearLastRedirectAuthError,
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
} from "@/lib/firebase";
import {
  AdminAuditEntry,
  AppAccessSettings,
  buildTallyEmbedUrl,
  clearAdminAuditLog,
  CloudCompanySummary,
  computeCloudStorageSummary,
  CONFIGURATOR_CATEGORY_LABELS,
  ConfiguratorCategory,
  ConfiguratorEngine,
  DEFAULT_APP_ACCESS_SETTINGS,
  deleteCloudCompanyAsAdmin,
  deletePrivateConfigurator,
  extractTallyFormId,
  FIRESTORE_SECURITY_RULES,
  FIRESTORE_SPARK_QUOTA_BYTES,
  getAppAccessSettings,
  listCloudCompaniesForAdmin,
  listPrivateConfigurators,
  listTallySubmissionsForAdmin,
  logAdminAuditEvent,
  MODULE_SCOPE_LABELS,
  PrivateConfiguratorRule,
  PrivateModuleScope,
  saveAppAccessSettings,
  savePrivateConfigurator,
  slugifyConfiguratorId,
  subscribeAdminCloudSync,
} from "@/lib/adminConfig";
import type { AccessAuthDiag } from "./AdminAccessManagerTab";
import type { AppPermission, AppRole } from "@/lib/accessControl";
import type { TallySubmissionRecord } from "@/lib/tallyWebhook";

const AdminTabLoading = () => (
  <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-12 text-xs font-semibold text-slate-600">
    <RefreshCw className="mr-2 h-4 w-4 animate-spin text-amber-600" />
    Ladowanie modulu...
  </div>
);

const AdminAccessManagerTab = dynamic(
  () => import("./AdminAccessManagerTab").then((m) => m.AdminAccessManagerTab),
  { ssr: false, loading: AdminTabLoading }
);
const AdminAiControlCenter = dynamic(
  () => import("./AdminAiControlCenter").then((m) => m.AdminAiControlCenter),
  { ssr: false, loading: AdminTabLoading }
);
const AdminCloudStorageTab = dynamic(
  () => import("./AdminCloudStorageTab").then((m) => m.AdminCloudStorageTab),
  { ssr: false, loading: AdminTabLoading }
);
const AdminTallySubmissionsTab = dynamic(
  () => import("./AdminTallySubmissionsTab").then((m) => m.AdminTallySubmissionsTab),
  { ssr: false, loading: AdminTabLoading }
);

interface ServerPrincipalSummary {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  role: AppRole;
  permissions: AppPermission[];
  matchedBy: string;
  inviteStatus: string | null;
  roleVersion: number;
  isAdmin: boolean;
  canAccessAdminPanel: boolean;
}

interface ServerAuthError {
  status: number;
  code: string;
  error: string;
}

type AdminTab =
  | "overview"
  | "configurators"
  | "submissions"
  | "companies"
  | "storage"
  | "access_manager"
  | "ai_control_center"
  | "system";
type ConfigFilter = "all" | "active" | "locked";

interface HealthPayload {
  status: string;
  uptimeSec: number;
  timestamp: string;
  capabilities: Record<string, boolean>;
  cache?: {
    nbp?: { size?: number };
    vat?: { size?: number };
  };
}

const INPUT_CLS =
  "w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3.5 py-2.5 text-[14px] font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20";
const LABEL_CLS = "mb-1.5 block text-xs font-bold tracking-tight text-slate-700";

const CAPABILITY_LABELS: Record<string, string> = {
  nbpBatchProxy: "Proxy kursów NBP",
  vatWhiteListProxy: "Biała Lista VAT (MF)",
  ibanDirectory: "Katalog banków / IBAN",
  ksefValidator: "Walidator KSeF FA(3)",
  vectorPdfEngine: "Silnik wektorowy PDF",
  backupValidator: "Walidator kopii JSON",
  aiAssistant: "Asystent Lisek AI (Gemini / Groq)",
  mailRelay: "Relay pocztowy (Resend)",
};

const EXTERNAL_LINKS = [
  {
    label: "Firebase Authentication",
    desc: "Zarządzaj użytkownikami Google OAuth i domenami.",
    href: "https://console.firebase.google.com/project/calcupdf-d0a22/authentication/users",
  },
  {
    label: "Firebase Firestore Data",
    desc: "Podgląd kolekcji companies, private_configurators i app_settings.",
    href: "https://console.firebase.google.com/project/calcupdf-d0a22/firestore/databases/-default-/data",
  },
  {
    label: "Firebase Firestore Rules",
    desc: "Wklej i opublikuj reguły bezpieczeństwa dostępu.",
    href: "https://console.firebase.google.com/project/calcupdf-d0a22/firestore/rules",
  },
  {
    label: "Cloudflare Workers Dashboard",
    desc: "Buildy, sekrety, domeny i Email Routing dla calcupdf.com.",
    href: "https://dash.cloudflare.com/",
  },
  {
    label: "Google Search Console",
    desc: "Indeksowanie stron SEO, mapa sitemap.xml i błędy crawla.",
    href: "https://search.google.com/search-console",
  },
  {
    label: "Google AdSense",
    desc: "Status weryfikacji calcupdf.com i przychody reklamowe.",
    href: "https://adsense.google.com/",
  },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

function parseEmailList(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((x) => x.trim().toLowerCase())
        .filter((x) => x.includes("@"))
    )
  );
}

export function AdminDashboardClient() {
  const firebaseReady = isFirebaseConfigured();

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseReady);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  const [loadingData, setLoadingData] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);
  const [savingRule, setSavingRule] = useState(false);
  const [deletingCompanyUid, setDeletingCompanyUid] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rulesCopied, setRulesCopied] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const [accessSettings, setAccessSettings] = useState<AppAccessSettings>(
    DEFAULT_APP_ACCESS_SETTINGS
  );
  const [configs, setConfigs] = useState<PrivateConfiguratorRule[]>([]);
  const [companies, setCompanies] = useState<CloudCompanySummary[]>([]);
  const [submissions, setSubmissions] = useState<TallySubmissionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [syncMode, setSyncMode] = useState<"live" | "connecting" | "error">("connecting");
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // Filters
  const [configQuery, setConfigQuery] = useState("");
  const [configFilter, setConfigFilter] = useState<ConfigFilter>("all");
  const [engineFilter, setEngineFilter] = useState<"all" | ConfiguratorEngine>("all");
  const [companyQuery, setCompanyQuery] = useState("");

  // Inspect company modal, live Tally preview modal & safe confirmation modal
  const [selectedCompany, setSelectedCompany] = useState<CloudCompanySummary | null>(null);
  const [previewTallyId, setPreviewTallyId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [showTallyGuide, setShowTallyGuide] = useState(false);
  const [checkEmailInput, setCheckEmailInput] = useState("");

  // Create / Edit configurator form state
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingCreatedAt, setEditingCreatedAt] = useState<string | undefined>(undefined);
  const [slugTouched, setSlugTouched] = useState(false);
  const [formEngine, setFormEngine] = useState<ConfiguratorEngine>("tally");
  const [formCategory, setFormCategory] = useState<ConfiguratorCategory>("wyceny");
  const [formTallyUrl, setFormTallyUrl] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formClientCompany, setFormClientCompany] = useState("");
  const [formScope, setFormScope] = useState<PrivateModuleScope>("all");
  const [formEmails, setFormEmails] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formActive, setFormActive] = useState(true);

  const [serverPrincipal, setServerPrincipal] = useState<ServerPrincipalSummary | null>(null);
  const [serverAuthDiag, setServerAuthDiag] = useState<AccessAuthDiag | null>(null);
  const [serverAuthError, setServerAuthError] = useState<ServerAuthError | null>(null);
  const [serverAuthChecking, setServerAuthChecking] = useState(false);
  const [loginErrorMsg, setLoginErrorMsg] = useState<string | null>(null);

  const isAdmin = Boolean(serverPrincipal?.isAdmin);
  const canEnterAdmin = Boolean(serverPrincipal?.canAccessAdminPanel);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const verifyServerAccess = useCallback(async (targetUser: User | null, forceRefresh = false) => {
    if (!targetUser) {
      setServerPrincipal(null);
      setServerAuthError(null);
      setServerAuthDiag(null);
      setServerAuthChecking(false);
      return;
    }
    setServerAuthChecking(true);
    setServerAuthError(null);
    try {
      const fetchMe = async (refresh: boolean) => {
        const token = await targetUser.getIdToken(refresh);
        return fetch("/api/admin/access/me", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
      };
      let res = await fetchMe(forceRefresh);
      if (res.status === 401 && !forceRefresh) {
        res = await fetchMe(true);
      }
      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        principal?: ServerPrincipalSummary;
        authDiag?: AccessAuthDiag;
      };
      if (data.authDiag) setServerAuthDiag(data.authDiag);
      if (res.ok && data.ok && data.principal) {
        setServerPrincipal(data.principal);
        if (!data.principal.canAccessAdminPanel) {
          setServerAuthError({
            status: 403,
            code: "INSUFFICIENT_ROLE",
            error: "Twoje konto nie posiada roli uprawniajacej do panelu administratora.",
          });
        }
      } else {
        setServerPrincipal(null);
        const resolvedCode = data.code || (res.status === 401 ? "INVALID_TOKEN" : res.status === 503 ? "ADMIN_CONFIG_MISSING" : "FORBIDDEN");
        const fallbackByCode: Record<string, string> = {
          MISSING_TOKEN: "Brak tokenu autoryzacyjnego Firebase. Zaloguj sie ponownie.",
          TOKEN_EXPIRED: "Token sesji Firebase wygasl. Odswiez sesje lub zaloguj sie ponownie.",
          INVALID_TOKEN: "Token autoryzacyjny Firebase jest nieprawidlowy.",
          EMAIL_NOT_VERIFIED: "Konto wymaga zweryfikowanego adresu e-mail (email_verified = true).",
          ACCOUNT_SUSPENDED: "Dostep dla tego konta zostal zawieszony przez administratora.",
          INVITE_REVOKED: "Zaproszenie lub rola dla tego konta zostaly cofniete.",
          INVITE_EXPIRED: "Zaproszenie wygaslo. Popros administratora o nowe zaproszenie.",
          INSUFFICIENT_ROLE: "Twoje konto nie posiada roli uprawniajacej do panelu administratora.",
          ADMIN_CONFIG_MISSING: "Brak pelnej konfiguracji autoryzacji po stronie serwera.",
          AUTH_SERVICE_UNAVAILABLE: "Usluga weryfikacji tozsamosci (Google JWKS) jest chwilowo niedostepna.",
          FORBIDDEN: "Zalogowane konto nie znajduje sie na liscie uprawnionych kont po stronie serwera.",
        };
        setServerAuthError({
          status: res.status,
          code: resolvedCode,
          error: data.error || fallbackByCode[resolvedCode] || fallbackByCode.FORBIDDEN,
        });
      }
    } catch {
      setServerPrincipal(null);
      setServerAuthError({
        status: 503,
        code: "AUTH_SERVICE_UNAVAILABLE",
        error: "Nie udalo sie zweryfikowac uprawnien po stronie serwera.",
      });
    } finally {
      setServerAuthChecking(false);
    }
  }, []);

  // Auth subscription
  useEffect(() => {
    if (!firebaseReady) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState(
      (u) => {
        if (!active) return;
        setUser(u);
        setAuthReady(true);
        if (u) setLoginErrorMsg(null);
      },
      (redirectErr) => {
        if (!active) return;
        setLoginErrorMsg(formatFirebaseAuthError(redirectErr, "pl"));
      }
    ).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [firebaseReady]);

  // Verify real server-side principal whenever Firebase user changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void verifyServerAccess(user, false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, verifyServerAccess]);

  // Manual reload handler (event-safe)
  const loadAll = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg(null);
    setHealthError(false);

    const [dataRes, healthRes] = await Promise.allSettled([
      Promise.all([
        listPrivateConfigurators(),
        listCloudCompaniesForAdmin(),
        getAppAccessSettings(),
        listTallySubmissionsForAdmin().catch(() => []),
      ]),
      fetch("/api/health", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as HealthPayload;
      }),
    ]);

    if (dataRes.status === "fulfilled") {
      const [cfgs, comps, settings, subs] = dataRes.value;
      setConfigs(cfgs);
      setCompanies(comps);
      setAccessSettings(settings);
      setSubmissions(subs);
      setSyncMode("live");
      setLastSyncAt(new Date().toISOString());
    } else {
      const err = dataRes.reason;
      setSyncMode("error");
      setErrorMsg(
        err instanceof Error
          ? `${err.message} - upewnij się, że wkleiłeś aktualne reguły z zakładki „System i Reguły” w Firebase Firestore → Rules.`
          : "Brak uprawnień Firestore - zaktualizuj reguły w Firebase Console."
      );
    }

    if (healthRes.status === "fulfilled") {
      setHealth(healthRes.value);
    } else {
      setHealth(null);
      setHealthError(true);
    }

    setLoadingData(false);
  }, []);

  // Real-time Firebase Firestore synchronization across all 3 collections + initial /api/health probe
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    let unsub: (() => void) | null = null;

    const timer = window.setTimeout(() => {
      void fetch("/api/health", { cache: "no-store" })
        .then(async (r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return (await r.json()) as HealthPayload;
        })
        .then((payload) => {
          if (active) {
            setHealth(payload);
            setHealthError(false);
          }
        })
        .catch(() => {
          if (active) {
            setHealth(null);
            setHealthError(true);
          }
        });

      void subscribeAdminCloudSync({
        onConfigs: (items) => {
          if (!active) return;
          setConfigs(items);
          setSyncMode("live");
        },
        onCompanies: (rows) => {
          if (!active) return;
          setCompanies(rows);
          setSyncMode("live");
        },
        onAccessSettings: (settings) => {
          if (!active) return;
          setAccessSettings(settings);
          setSyncMode("live");
        },
        onSubmissions: (subs) => {
          if (!active) return;
          setSubmissions(subs);
          setSyncMode("live");
        },
        onAuditLogs: (logs) => {
          if (!active) return;
          setAuditLogs(logs);
          setSyncMode("live");
        },
        onSyncTick: (iso) => {
          if (active) setLastSyncAt(iso);
        },
        onError: (err) => {
          if (!active) return;
          setSyncMode("error");
          setErrorMsg(
            `${err.message} - upewnij się, że wkleiłeś aktualne reguły z zakładki „System i Reguły” w Firebase Firestore → Rules.`
          );
        },
      })
        .then((fn) => {
          if (active) unsub = fn;
          else fn();
        })
        .catch((err) => {
          if (!active) return;
          setSyncMode("error");
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Nie udało się połączyć z synchronizacją Firebase Firestore."
          );
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (unsub) unsub();
    };
  }, [isAdmin]);

  const storageSummary = useMemo(
    () => computeCloudStorageSummary(companies, configs, accessSettings),
    [companies, configs, accessSettings]
  );

  // KPI calculations
  const stats = useMemo(() => {
    const activeCfgs = configs.filter((c) => c.active).length;
    const lockedCfgs = configs.length - activeCfgs;
    const totalEmployees = companies.reduce((sum, c) => sum + c.employeesCount, 0);
    const totalCatalog = companies.reduce((sum, c) => sum + c.catalogCount, 0);
    const totalBytes = storageSummary.totalBytes;
    const quotaPercent = Math.min(100, (totalBytes / FIRESTORE_SPARK_QUOTA_BYTES) * 100);
    return {
      activeCfgs,
      lockedCfgs,
      totalEmployees,
      totalCatalog,
      totalBytes,
      quotaPercent,
    };
  }, [configs, companies, storageSummary.totalBytes]);

  const parsedFormEmails = useMemo(() => parseEmailList(formEmails), [formEmails]);
  const detectedTallyId = useMemo(() => extractTallyFormId(formTallyUrl), [formTallyUrl]);

  const filteredConfigs = useMemo(() => {
    const q = configQuery.trim().toLowerCase();
    return configs.filter((cfg) => {
      if (configFilter === "active" && !cfg.active) return false;
      if (configFilter === "locked" && cfg.active) return false;
      if (engineFilter !== "all" && cfg.engine !== engineFilter) return false;
      if (!q) return true;
      return (
        cfg.title.toLowerCase().includes(q) ||
        cfg.slug.toLowerCase().includes(q) ||
        cfg.clientCompany.toLowerCase().includes(q) ||
        cfg.tallyFormId.toLowerCase().includes(q) ||
        cfg.allowedEmails.some((e) => e.includes(q)) ||
        cfg.notes.toLowerCase().includes(q)
      );
    });
  }, [configs, configQuery, configFilter, engineFilter]);

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        c.companyNip.toLowerCase().includes(q) ||
        c.contactEmail.toLowerCase().includes(q) ||
        c.uid.toLowerCase().includes(q)
    );
  }, [companies, companyQuery]);

  const resetForm = () => {
    setEditingRuleId(null);
    setEditingCreatedAt(undefined);
    setSlugTouched(false);
    setFormEngine("tally");
    setFormCategory("wyceny");
    setFormTallyUrl("");
    setFormTitle("");
    setFormSlug("");
    setFormClientCompany("");
    setFormScope("all");
    setFormEmails("");
    setFormNotes("");
    setFormActive(true);
  };

  const startEditConfigurator = (cfg: PrivateConfiguratorRule) => {
    setEditingRuleId(cfg.id);
    setEditingCreatedAt(cfg.createdAt || undefined);
    setSlugTouched(true);
    setFormEngine(cfg.engine);
    setFormCategory(cfg.category);
    setFormTallyUrl(cfg.tallyUrl || cfg.tallyFormId || "");
    setFormTitle(cfg.title);
    setFormSlug(cfg.slug);
    setFormClientCompany(cfg.clientCompany);
    setFormScope(cfg.moduleScope);
    setFormEmails(cfg.allowedEmails.join(", "));
    setFormNotes(cfg.notes);
    setFormActive(cfg.active);
    setActiveTab("configurators");
  };

  const prefillConfiguratorFromCompany = (comp: CloudCompanySummary) => {
    const cleanName = comp.companyName === "Bez nazwy" ? "Klient B2B" : comp.companyName;
    setEditingRuleId(null);
    setEditingCreatedAt(undefined);
    setSlugTouched(true);
    setFormEngine("tally");
    setFormCategory("wyceny");
    setFormTallyUrl("");
    setFormTitle(`Konfigurator ${cleanName}`);
    setFormSlug(slugifyConfiguratorId(cleanName));
    setFormClientCompany(cleanName);
    setFormScope("all");
    setFormEmails(comp.contactEmail || "");
    setFormNotes(comp.companyNip && comp.companyNip !== "-" ? `NIP: ${comp.companyNip}` : "");
    setFormActive(true);
    setSelectedCompany(null);
    setActiveTab("configurators");
  };

  const handleToggleGlobalLock = async () => {
    if (!user?.email) return;
    setSavingAccess(true);
    setErrorMsg(null);
    try {
      const next = await saveAppAccessSettings(
        { configuratorsLocked: !accessSettings.configuratorsLocked },
        user.email
      );
      setAccessSettings(next);
      void logAdminAuditEvent({
        action: "toggle_global_lock",
        target: "/konfiguratory",
        details: next.configuratorsLocked ? "Zamknięto pod logowanie Google" : "Otwarto publicznie",
        actorEmail: user.email,
      });
      showNotice(
        next.configuratorsLocked
          ? "Zamknięto sekcję /konfiguratory - wymagane logowanie Google i uprawnienie."
          : "Otwarto sekcję /konfiguratory dla wszystkich użytkowników."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Nie udało się zapisać globalnej blokady."
      );
    } finally {
      setSavingAccess(false);
    }
  };

  const handleSaveConfigurator = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = formTitle.trim();
    const cleanSlug = slugifyConfiguratorId(formSlug || cleanTitle);
    if (!cleanTitle || !cleanSlug) {
      setErrorMsg("Podaj nazwę konfiguratora oraz poprawny identyfikator (slug).");
      return;
    }
    if (formEngine === "tally" && !detectedTallyId) {
      setErrorMsg(
        "Wklej poprawny link formularza Tally (np. https://tally.so/r/wxyz12) lub samo jego ID."
      );
      return;
    }
    if (parsedFormEmails.length === 0) {
      setErrorMsg("Podaj co najmniej jeden poprawny adres e-mail Google klienta.");
      return;
    }

    setSavingRule(true);
    setErrorMsg(null);
    try {
      // If slug changed while editing an existing rule, remove the old doc ID afterwards
      const previousId = editingRuleId;
      await savePrivateConfigurator({
        id: cleanSlug,
        slug: cleanSlug,
        title: cleanTitle,
        clientCompany: formClientCompany.trim(),
        engine: formEngine,
        category: formCategory,
        tallyUrl: formEngine === "tally" ? formTallyUrl.trim() : "",
        tallyFormId: formEngine === "tally" ? detectedTallyId || "" : "",
        moduleScope: formScope,
        allowedEmails: parsedFormEmails,
        active: formActive,
        notes: formNotes.trim(),
        createdAt: editingCreatedAt,
      });
      if (previousId && previousId !== cleanSlug) {
        await deletePrivateConfigurator(previousId);
      }
      void logAdminAuditEvent({
        action: previousId ? "update_configurator" : "create_configurator",
        target: cleanSlug,
        details: `${cleanTitle} (${formEngine === "tally" ? "Tally" : "3D"}) · ${parsedFormEmails.length} e-mail(i)`,
        actorEmail: user?.email || "",
      });
      resetForm();
      showNotice(
        previousId
          ? `Zaktualizowano konfigurator „${cleanTitle}”.`
          : `Utworzono prywatny konfigurator „${cleanTitle}”.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd zapisu konfiguratora.");
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRuleActive = async (cfg: PrivateConfiguratorRule) => {
    setErrorMsg(null);
    try {
      await savePrivateConfigurator({ ...cfg, active: !cfg.active });
      void logAdminAuditEvent({
        action: "toggle_configurator_active",
        target: cfg.slug,
        details: !cfg.active ? `Odblokowano „${cfg.title}”` : `Zablokowano „${cfg.title}”`,
        actorEmail: user?.email || "",
      });
      showNotice(
        !cfg.active
          ? `Odblokowano konfigurator „${cfg.title}”.`
          : `Zablokowano konfigurator „${cfg.title}”.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd zmiany statusu.");
    }
  };

  const handleDeleteRule = (cfg: PrivateConfiguratorRule) => {
    setConfirmDialog({
      title: "Usuń zamknięty konfigurator",
      message: `Czy na pewno usunąć zamknięty konfigurator „${cfg.title}” (${cfg.slug})? Klienci stracą do niego dostęp.`,
      confirmLabel: "Usuń konfigurator",
      onConfirm: async () => {
        setErrorMsg(null);
        try {
          await deletePrivateConfigurator(cfg.id);
          void logAdminAuditEvent({
            action: "delete_configurator",
            target: cfg.slug,
            details: `Usunięto „${cfg.title}”`,
            actorEmail: user?.email || "",
          });
          if (editingRuleId === cfg.id) resetForm();
          showNotice(`Usunięto konfigurator „${cfg.title}”.`);
          await loadAll();
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : "Błąd usuwania konfiguratora.");
        }
      },
    });
  };

  const handleDeleteCompany = (comp: CloudCompanySummary) => {
    setConfirmDialog({
      title: "Trwałe usunięcie profilu (RODO)",
      message: `Czy trwale usunąć profil chmurowy firmy „${comp.companyName}” (UID: ${comp.uid}) z Firestore? Tej operacji nie można cofnąć.`,
      confirmLabel: "Usuń trwale (RODO)",
      onConfirm: async () => {
        setDeletingCompanyUid(comp.uid);
        setErrorMsg(null);
        try {
          await deleteCloudCompanyAsAdmin(comp.uid);
          void logAdminAuditEvent({
            action: "delete_company_rodo",
            target: comp.companyName,
            details: `Usunięto profil chmurowy RODO (UID: ${comp.uid.slice(0, 12)}…)`,
            actorEmail: user?.email || "",
          });
          if (selectedCompany?.uid === comp.uid) setSelectedCompany(null);
          showNotice(`Usunięto dane chmurowe firmy „${comp.companyName}”.`);
          await loadAll();
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : "Błąd usuwania firmy z chmury.");
        } finally {
          setDeletingCompanyUid(null);
        }
      },
    });
  };

  const handleCopyLink = (cfg: PrivateConfiguratorRule) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://calcupdf.com";
    const url = `${origin}/konfiguratory?private=${cfg.slug}`;
    void navigator.clipboard.writeText(url);
    setCopiedLinkId(cfg.id);
    showNotice("Skopiowano link prywatnego konfiguratora.");
    window.setTimeout(() => {
      setCopiedLinkId((prev) => (prev === cfg.id ? null : prev));
    }, 2000);
  };

  // --- AUTH GATES ---
  if (!firebaseReady) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-amber-300 bg-white p-8 text-center shadow-sm space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-950">
            Brak konfiguracji Firebase
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Zmienne środowiskowe <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code> nie są
            dostępne w tym środowisku. Na produkcji (<code className="font-mono">calcupdf.com</code>)
            logowanie Google działa po stronie Cloudflare Workers.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-600 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Wróć na Start
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!authReady || (user && serverAuthChecking && !serverPrincipal && !serverAuthError)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center space-y-3">
        <RefreshCw className="mx-auto h-6 w-6 animate-spin text-amber-600" />
        <p className="text-sm font-semibold text-slate-600">
          Sprawdzam uprawnienia administratora CalcuPDF po stronie serwera...
        </p>
      </div>
    );
  }

  if (!user || !canEnterAdmin) {
    const errCode = serverAuthError?.code;
    const isConfigMissing = errCode === "ADMIN_CONFIG_MISSING";
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-8 py-6 text-center text-white">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-400">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">
              Centrum Administratora CalcuPDF
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Strefa zastrzeżona - Dostęp egzekwowany po stronie serwera
            </p>
          </div>

          <div className="p-7 text-center space-y-4">
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
              {user ? (
                <>
                  Zalogowano jako <strong className="text-slate-900">{user.email}</strong>.{" "}
                  {serverAuthError?.error || "To konto nie posiada uprawnień po stronie serwera."}
                </>
              ) : (
                "Zaloguj się kontem Google z przyznaną rolą, aby zarządzać panelami administracyjnymi, zaproszeniami e-mail oraz modułami AI."
              )}
            </p>

            {user && serverAuthError && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs text-amber-950 space-y-2">
                <div className="flex items-center justify-between gap-2 font-extrabold">
                  <span>Kod diagnostyczny: {serverAuthError.code}</span>
                  <span className="font-mono text-[11px]">HTTP {serverAuthError.status}</span>
                </div>
                {serverAuthDiag && (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <span>
                      FIREBASE_PROJECT_ID:{" "}
                      <strong>{serverAuthDiag.projectConfigured ? "OK" : "BRAK"}</strong>
                    </span>
                    <span>
                      Allowlista serwera:{" "}
                      <strong>{serverAuthDiag.allowlistConfigured ? "OK" : "BRAK"}</strong>
                    </span>
                    <span>
                      E-mail zweryfikowany:{" "}
                      <strong>{user.emailVerified ? "TAK" : "NIE"}</strong>
                    </span>
                    <span>
                      Konto OWNER_ADMIN:{" "}
                      <strong>{serverAuthDiag.hasOwnerEnv ? "OK" : "Brak jawnego env"}</strong>
                    </span>
                  </div>
                )}
                {isConfigMissing && (
                  <p className="text-[11px] leading-relaxed text-amber-900">
                    Skonfiguruj po stronie serwera (Cloudflare Workers lub{" "}
                    <code className="font-mono">.env.local</code>) zmienne{" "}
                    <code className="font-mono">FIREBASE_PROJECT_ID</code> oraz co najmniej jedna z:{" "}
                    <code className="font-mono">OWNER_ADMIN_EMAIL</code>,{" "}
                    <code className="font-mono">OWNER_ADMIN_EMAILS</code>,{" "}
                    <code className="font-mono">OWNER_ADMIN_UIDS</code>,{" "}
                    <code className="font-mono">ADMIN_UIDS</code> lub{" "}
                    <code className="font-mono">ADMIN_EMAILS</code>.
                  </p>
                )}
                {errCode === "TOKEN_EXPIRED" && (
                  <p className="text-[11px] leading-relaxed text-amber-900">
                    Kliknij &quot;Sprawdz ponownie&quot;, aby odswiezyc token sesji Firebase.
                  </p>
                )}
                {errCode === "EMAIL_NOT_VERIFIED" && (
                  <p className="text-[11px] leading-relaxed text-amber-900">
                    Potwierdz adres e-mail na swoim koncie Firebase, a nastepnie kliknij
                    &quot;Sprawdz ponownie&quot;.
                  </p>
                )}
              </div>
            )}

            {loginErrorMsg && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-left text-xs font-semibold text-rose-900">
                {loginErrorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {user && (
                <button
                  type="button"
                  onClick={() => void verifyServerAccess(user, true)}
                  disabled={serverAuthChecking}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${serverAuthChecking ? "animate-spin" : ""}`} />
                  Sprawdz ponownie
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearLastRedirectAuthError();
                  setLoginErrorMsg(null);
                  void signInWithGoogle().catch((err) => {
                    setLoginErrorMsg(formatFirebaseAuthError(err, "pl"));
                  });
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-600 transition-colors cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-amber-400" />
                {user ? "Przelacz konto Google" : "Zaloguj sie przez Google"}
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Wyloguj
                </button>
              )}
              <Link
                href="/"
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Wróć na Start
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- MAIN EXECUTIVE ADMIN DASHBOARD ---
  const hasPerm = (perm: AppPermission) =>
    Boolean(serverPrincipal?.permissions?.includes(perm));
  const allTabs: { id: AdminTab; label: string; badge?: number; icon: React.ReactNode; visible: boolean; group: "core" | "settings" }[] = [
    { id: "overview", label: "Przegląd", icon: <LayoutDashboard className="h-4 w-4" />, visible: true, group: "core" },
    {
      id: "configurators",
      label: "Konfiguratory",
      badge: configs.length,
      icon: <Sliders className="h-4 w-4" />,
      visible: isAdmin,
      group: "core",
    },
    {
      id: "submissions",
      label: "Zgłoszenia",
      badge: submissions.filter((s) => s.status === "new").length || submissions.length,
      icon: <Inbox className="h-4 w-4" />,
      visible: isAdmin,
      group: "core",
    },
    {
      id: "companies",
      label: "Firmy w chmurze",
      badge: companies.length,
      icon: <Building2 className="h-4 w-4" />,
      visible: isAdmin,
      group: "core",
    },
    {
      id: "storage",
      label: "Pamięć w chmurze",
      badge: storageSummary.totalDocs,
      icon: <HardDrive className="h-4 w-4" />,
      visible: isAdmin,
      group: "core",
    },
    {
      id: "access_manager",
      label: "Użytkownicy i uprawnienia",
      icon: <ShieldCheck className="h-4 w-4" />,
      visible: hasPerm("manage_invites"),
      group: "settings",
    },
    {
      id: "ai_control_center",
      label: "Sztuczna inteligencja",
      icon: <Bot className="h-4 w-4" />,
      visible:
        hasPerm("provider_manager") ||
        hasPerm("ai_runtime") ||
        hasPerm("assistant_access") ||
        hasPerm("ai_keys"),
      group: "settings",
    },
    {
      id: "system",
      label: "Ogólne, Bezpieczeństwo i Reguły",
      icon: <FileCode2 className="h-4 w-4" />,
      visible: hasPerm("system_settings") || isAdmin,
      group: "settings",
    },
  ];
  const tabs = allTabs.filter((t) => t.visible);

  const aiOk = Boolean(health?.capabilities?.aiAssistant);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 space-y-5">
      {/* OBSIDIAN EXECUTIVE HEADER */}
      <header className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 p-5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Link
              href="/"
              title="Wróć na stronę główną"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            {user.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoURL}
                alt={user.displayName || "Admin"}
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-xl border border-amber-400/60 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/20 text-amber-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Centrum Administratora CalcuPDF
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                    health && !healthError
                      ? aiOk
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                        : "border-amber-400/40 bg-amber-500/15 text-amber-200"
                      : "border-rose-400/40 bg-rose-500/15 text-rose-200"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      health && !healthError
                        ? aiOk
                          ? "bg-emerald-400"
                          : "bg-amber-400"
                        : "bg-rose-400"
                    }`}
                  />
                  {health && !healthError
                    ? aiOk
                      ? "Online · AI OK"
                      : "Online · Brak AI"
                    : healthError
                      ? "Health Offline"
                      : "Sprawdzam..."}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                    syncMode === "live"
                      ? "border-sky-400/40 bg-sky-500/15 text-sky-200"
                      : syncMode === "connecting"
                        ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                        : "border-rose-400/40 bg-rose-500/15 text-rose-200"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      syncMode === "live"
                        ? "bg-sky-400"
                        : syncMode === "connecting"
                          ? "bg-amber-400 animate-pulse"
                          : "bg-rose-400"
                    }`}
                  />
                  {syncMode === "live"
                    ? `Live Firebase${lastSyncAt ? ` · ${lastSyncAt.slice(11, 19)}` : ""}`
                    : syncMode === "connecting"
                      ? "Łączenie Firebase..."
                      : "Błąd Firebase"}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Właściciel: <strong className="text-amber-300">{user.email}</strong> ·{" "}
                {accessSettings.configuratorsLocked
                  ? "🔒 /konfiguratory zamknięte"
                  : "🔓 /konfiguratory otwarte"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
              Odśwież
            </button>
            <Link
              href="/konfiguratory"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              <Eye className="h-3.5 w-3.5 text-amber-300" />
              Podgląd /konfiguratory
            </Link>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
              title="Wyloguj administratora"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Wyloguj</span>
            </button>
          </div>
        </div>
      </header>

      {/* TOASTS */}
      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-amber-700 hover:text-amber-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 5 KPI CARDS (Golden Standard border-l-4) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span>Firmy</span>
            <Building2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-950 tabular-nums">
            {companies.length}
          </div>
          <div className="text-[11px] text-slate-500">Profile w Firestore</div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span>Aktywne</span>
            <LockOpen className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-950 tabular-nums">
            {stats.activeCfgs}
          </div>
          <div className="text-[11px] text-slate-500">Konfiguratory B2B</div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span>Zablokowane</span>
            <Lock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-950 tabular-nums">
            {stats.lockedCfgs}
          </div>
          <div className="text-[11px] text-slate-500">Wstrzymane dostępy</div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span>Zespół / Katalog</span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-950 tabular-nums">
            {stats.totalEmployees} <span className="text-sm font-bold text-slate-400">/</span>{" "}
            {stats.totalCatalog}
          </div>
          <div className="text-[11px] text-slate-500">Doradcy / pozycje usług</div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab("storage")}
          className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-200 border-l-4 border-l-violet-600 bg-white p-4 text-left shadow-xs hover:border-violet-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span>Firestore</span>
            <HardDrive className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-950 tabular-nums">
            {formatBytes(stats.totalBytes)}
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-violet-600 transition-all"
              style={{ width: `${Math.max(stats.totalBytes > 0 ? 2 : 0, stats.quotaPercent)}%` }}
            />
          </div>
          <div className="mt-0.5 text-[10.5px] text-violet-700 font-semibold">
            {stats.quotaPercent.toFixed(3)}% z 1 GB Spark · Zobacz →
          </div>
        </button>
      </section>

      {/* UNIFIED NAVIGATION: OPERACJE + USTAWIENIA SYSTEMOWE */}
      <nav
        aria-label="Zakładki administratora"
        className="space-y-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs"
      >
        <div className="flex flex-wrap gap-2">
          {tabs.filter((t) => t.group === "core").map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-[13px] font-extrabold transition-all cursor-pointer ${
                  active
                    ? "bg-slate-950 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                <span className={active ? "text-amber-400" : "text-slate-400"}>{tab.icon}</span>
                <span>{tab.label}</span>
                {typeof tab.badge === "number" && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                      active ? "bg-amber-400/20 text-amber-200" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {tabs.some((t) => t.group === "settings") && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
            <span className="px-2 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
              Ustawienia systemowe:
            </span>
            {tabs.filter((t) => t.group === "settings").map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? "bg-[#20252B] text-white shadow-xs"
                      : "bg-[#F6F3EE] text-[#20252B] hover:bg-[#DCE8E6]/70"
                  }`}
                >
                  <span className={active ? "text-[#E98636]" : "text-[#A94D0E]"}>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* Global Lock Control */}
          <section
            className={`rounded-2xl border border-l-4 bg-white p-5 sm:p-6 shadow-xs ${
              accessSettings.configuratorsLocked
                ? "border-amber-300 border-l-amber-500"
                : "border-emerald-300 border-l-emerald-600"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 max-w-2xl">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                    accessSettings.configuratorsLocked
                      ? "bg-amber-100 text-amber-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {accessSettings.configuratorsLocked ? (
                    <Lock className="h-6 w-6" />
                  ) : (
                    <LockOpen className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-950">
                    Globalna blokada sekcji /konfiguratory
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                    {accessSettings.configuratorsLocked
                      ? "ZAMKNIĘTE (zalecane): użytkownicy widzą ekran logowania z kłódką i wchodzą wyłącznie do prywatnego konfiguratora przypisanego do ich e-maila Google."
                      : "OTWARTE PUBLICZNIE: każdy gość może korzystać z demonstracyjnych konfiguratorów 3D bez logowania."}
                  </p>
                  {accessSettings.updatedAt && (
                    <p className="mt-1 text-[11px] font-medium text-slate-400">
                      Ostatnia zmiana: {formatDateTime(accessSettings.updatedAt)} ·{" "}
                      {accessSettings.updatedBy || "system"}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={savingAccess}
                onClick={() => void handleToggleGlobalLock()}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors disabled:opacity-60 cursor-pointer ${
                  accessSettings.configuratorsLocked
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-slate-950 hover:bg-amber-600"
                }`}
              >
                {savingAccess ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : accessSettings.configuratorsLocked ? (
                  <LockOpen className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                {accessSettings.configuratorsLocked
                  ? "Otwórz publicznie"
                  : "Zamknij pod logowanie"}
              </button>
            </div>
          </section>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setActiveTab("configurators");
              }}
              className="flex flex-col items-start gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-indigo-400 hover:shadow-xs transition-all cursor-pointer"
            >
              <Plus className="h-5 w-5 text-indigo-600" />
              <span className="text-sm font-extrabold text-slate-950">Nowy konfigurator</span>
              <span className="text-xs text-slate-500">Przypisz moduł 3D do maili klienta</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("companies")}
              className="flex flex-col items-start gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-400 hover:shadow-xs transition-all cursor-pointer"
            >
              <Building2 className="h-5 w-5 text-emerald-600" />
              <span className="text-sm font-extrabold text-slate-950">Przeglądaj firmy</span>
              <span className="text-xs text-slate-500">Profile, doradcy, katalog i RODO</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(FIRESTORE_SECURITY_RULES);
                setRulesCopied(true);
                showNotice("Skopiowano aktualne reguły Firestore do schowka.");
                window.setTimeout(() => setRulesCopied(false), 2000);
              }}
              className="flex flex-col items-start gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-amber-400 hover:shadow-xs transition-all cursor-pointer"
            >
              {rulesCopied ? (
                <Check className="h-5 w-5 text-emerald-600" />
              ) : (
                <Copy className="h-5 w-5 text-amber-600" />
              )}
              <span className="text-sm font-extrabold text-slate-950">
                {rulesCopied ? "Skopiowano reguły!" : "Kopiuj reguły Firestore"}
              </span>
              <span className="text-xs text-slate-500">Do wklejenia w Firebase Console</span>
            </button>

            <Link
              href="/konfiguratory"
              className="flex flex-col items-start gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-slate-900 hover:shadow-xs transition-all"
            >
              <Eye className="h-5 w-5 text-slate-900" />
              <span className="text-sm font-extrabold text-slate-950">Podgląd bramy B2B</span>
              <span className="text-xs text-slate-500">Zobacz /konfiguratory oczami klienta</span>
            </Link>
          </div>

          {/* Two recent lists */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Ostatnie zamknięte konfiguratory
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("configurators")}
                  className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  Wszystkie ({configs.length}) →
                </button>
              </div>
              {configs.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                  Nie utworzono jeszcze żadnego prywatnego konfiguratora.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {configs.slice(0, 5).map((cfg) => (
                    <div
                      key={cfg.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">{cfg.title}</div>
                        <div className="truncate text-[11px] text-slate-500">
                          {MODULE_SCOPE_LABELS[cfg.moduleScope].pl} ·{" "}
                          {cfg.allowedEmails.length} e-mail(i)
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                          cfg.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {cfg.active ? "Aktywny" : "Zablokowany"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Ostatnie firmy w chmurze
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("companies")}
                  className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                >
                  Wszystkie ({companies.length}) →
                </button>
              </div>
              {companies.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                  Brak zsynchronizowanych firm lub wymagana publikacja reguł Firestore.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {companies.slice(0, 5).map((comp) => (
                    <div
                      key={comp.uid}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">
                          {comp.companyName}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          NIP: {comp.companyNip} · {comp.employeesCount} dor. · {comp.catalogCount}{" "}
                          poz.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCompany(comp)}
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Szczegóły
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CONFIGURATORS CRUD ==================== */}
      {activeTab === "configurators" && (
        <div className="space-y-5">
          {/* Create / Edit form */}
          <section className="rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-950">
                  {editingRuleId
                    ? `Edytuj konfigurator: ${editingRuleId}`
                    : "Dodaj nowy zamknięty konfigurator B2B"}
                </h2>
                <p className="text-xs text-slate-500">
                  Klient po zalogowaniu Google otrzyma dostęp wyłącznie do wskazanego modułu 3D pod
                  linkiem <code className="font-mono">/konfiguratory?private=slug</code>.
                </p>
              </div>
              {editingRuleId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Anuluj edycję
                </button>
              )}
            </div>

            <form onSubmit={handleSaveConfigurator} className="space-y-4">
              {/* Step 1: Engine selector */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormEngine("tally");
                    if (formCategory === "3d") setFormCategory("wyceny");
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                    formEngine === "tally"
                      ? "border-amber-500 bg-amber-50/70 shadow-xs"
                      : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-950">
                      Formularz Tally (Polecane)
                    </span>
                    <span className="rounded-full bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      Tally Engine
                    </span>
                  </div>
                  <span className="text-xs text-slate-600">
                    Tworzysz pytania i logikę w tally.so, a CalcuPDF chroni dostęp zamkiem Google.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormEngine("builtin");
                    setFormCategory("3d");
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                    formEngine === "builtin"
                      ? "border-indigo-600 bg-indigo-50/60 shadow-xs"
                      : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-950">
                      Wbudowany moduł 3D CalcuPDF
                    </span>
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                      WebGL 3D
                    </span>
                  </div>
                  <span className="text-xs text-slate-600">
                    Kuchnie, okna, fotowoltaika lub wykończenie pod klucz z eksportem do oferty A4.
                  </span>
                </button>
              </div>

              {/* Tally URL input + hidden fields cheat sheet */}
              {formEngine === "tally" && (
                <div className="rounded-xl border border-amber-300/80 bg-amber-50/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-end gap-2.5">
                    <div className="flex-1 min-w-[240px]">
                      <label className={LABEL_CLS}>
                        Link lub ID formularza Tally *{" "}
                        {detectedTallyId ? (
                          <span className="ml-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                            ✓ Wykryto ID: {detectedTallyId}
                          </span>
                        ) : formTallyUrl.trim() ? (
                          <span className="ml-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10.5px] font-extrabold text-rose-800">
                            Nieprawidłowy link Tally
                          </span>
                        ) : null}
                      </label>
                      <input
                        type="text"
                        value={formTallyUrl}
                        onChange={(e) => setFormTallyUrl(e.target.value)}
                        placeholder="np. https://tally.so/r/wxyz12 lub samo ID wxyz12"
                        className={`${INPUT_CLS} font-mono bg-white`}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!detectedTallyId}
                      onClick={() => detectedTallyId && setPreviewTallyId(detectedTallyId)}
                      className="inline-flex h-[42px] items-center gap-1.5 rounded-xl bg-slate-950 px-4 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-40 cursor-pointer"
                    >
                      <Eye className="h-4 w-4 text-amber-400" />
                      Podgląd formularza
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700">
                    <span className="font-bold">Automatyczne ukryte pola przekazywane do Tally:</span>
                    {["user_email", "company", "cfg_slug"].map((field) => (
                      <button
                        key={field}
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(field);
                          showNotice(`Skopiowano nazwę ukrytego pola: ${field}`);
                        }}
                        className="rounded-md border border-amber-300 bg-white px-2 py-0.5 font-mono font-bold text-amber-950 hover:bg-amber-100 cursor-pointer"
                        title="Kliknij, aby skopiować nazwę pola do Tally"
                      >
                        {field}
                      </button>
                    ))}
                    <span className="text-slate-500">(kliknij, aby skopiować)</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={LABEL_CLS}>Nazwa konfiguratora *</label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormTitle(val);
                      if (!slugTouched) setFormSlug(slugifyConfiguratorId(val));
                    }}
                    placeholder="np. Konfigurator Domów Norvil"
                    className={INPUT_CLS}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Slug URL (bez spacji) *</label>
                  <input
                    type="text"
                    value={formSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setFormSlug(slugifyConfiguratorId(e.target.value));
                    }}
                    placeholder="np. norvil-domy"
                    className={`${INPUT_CLS} font-mono`}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Firma klienta</label>
                  <input
                    type="text"
                    value={formClientCompany}
                    onChange={(e) => setFormClientCompany(e.target.value)}
                    placeholder="np. Norvil Polska"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Kategoria / Folder</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ConfiguratorCategory)}
                    className={INPUT_CLS}
                  >
                    {(Object.keys(CONFIGURATOR_CATEGORY_LABELS) as ConfiguratorCategory[]).map(
                      (key) => (
                        <option key={key} value={key}>
                          {CONFIGURATOR_CATEGORY_LABELS[key].pl}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {formEngine === "builtin" && (
                <div className="max-w-sm">
                  <label className={LABEL_CLS}>Zakres wbudowanego modułu 3D</label>
                  <select
                    value={formScope}
                    onChange={(e) => setFormScope(e.target.value as PrivateModuleScope)}
                    className={INPUT_CLS}
                  >
                    {(Object.keys(MODULE_SCOPE_LABELS) as PrivateModuleScope[]).map((key) => (
                      <option key={key} value={key}>
                        {MODULE_SCOPE_LABELS[key].pl}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>
                    Uprawnione e-maile Google (przecinek, spacja lub nowa linia) *
                  </label>
                  <textarea
                    rows={2}
                    value={formEmails}
                    onChange={(e) => setFormEmails(e.target.value)}
                    placeholder="np. wlasciciel@firma.pl, handlowiec@firma.pl"
                    className={INPUT_CLS}
                    required
                  />
                  {parsedFormEmails.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {parsedFormEmails.map((em) => (
                        <span
                          key={em}
                          className="rounded-md bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800"
                        >
                          {em}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLS}>Notatka wewnętrzna (widoczna dla klienta)</label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="np. Cennik 2026, abonament miesięczny, kontakt w sprawie aktualizacji"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Aktywny (uprawnieni użytkownicy mogą wejść od razu)
                </label>

                <div className="flex items-center gap-2">
                  {editingRuleId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Wyczyść
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingRule}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {savingRule ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : editingRuleId ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    {editingRuleId ? "Zapisz zmiany" : "Utwórz konfigurator"}
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Quick Client Email Access Simulator */}
          <section className="rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-950">
                  Sprawdź dostęp dla konkretnego e-maila Google
                </h3>
                <p className="text-xs text-slate-500">
                  Wpisz adres klienta, aby natychmiast sprawdzić, które konfiguratory zobaczy po
                  zalogowaniu na <code className="font-mono">/konfiguratory</code>.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={checkEmailInput}
                  onChange={(e) => setCheckEmailInput(e.target.value)}
                  placeholder="np. klient@firma.pl"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-xs font-semibold text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
                />
                {checkEmailInput && (
                  <button
                    type="button"
                    onClick={() => setCheckEmailInput("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {checkEmailInput.trim().includes("@") && (() => {
              const target = checkEmailInput.trim().toLowerCase();
              const isTargetAdmin =
                Boolean(serverPrincipal?.isAdmin && serverPrincipal.email?.toLowerCase() === target);
              const activeMatches = isTargetAdmin
                ? configs
                : configs.filter((c) => c.active && c.allowedEmails.includes(target));
              const lockedMatches = isTargetAdmin
                ? []
                : configs.filter((c) => !c.active && c.allowedEmails.includes(target));

              return (
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                    activeMatches.length > 0
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                      : "border-amber-200 bg-amber-50/70 text-amber-950"
                  }`}
                >
                  <div className="font-extrabold">
                    {isTargetAdmin
                      ? `👑 Konto Administratora (${target}) - widzi wszystkie konfiguratory (${configs.length}).`
                      : activeMatches.length > 0
                        ? `✓ ${target} zobaczy ${activeMatches.length} aktywny(ch) konfigurator(ów):`
                        : `🔒 ${target} nie ma obecnie dostępu do żadnego aktywnego konfiguratora.`}
                  </div>
                  {activeMatches.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeMatches.map((m) => (
                        <span
                          key={m.id}
                          className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-bold text-emerald-900"
                        >
                          {m.title} ({m.engine === "tally" ? "Tally" : "3D"})
                        </span>
                      ))}
                    </div>
                  )}
                  {lockedMatches.length > 0 && (
                    <div className="text-[11px] font-semibold text-amber-800">
                      Wstrzymane (zablokowane):{" "}
                      {lockedMatches.map((m) => m.title).join(", ")}
                    </div>
                  )}
                </div>
              );
            })()}
          </section>

          {/* Collapsible 4-step Tally Setup Guide */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTallyGuide((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs sm:text-sm font-extrabold text-amber-950 hover:bg-amber-100/50 cursor-pointer"
            >
              <span>📘 Ściągawka: Jak dobrze zorganizować nowy konfigurator w Tally (4 kroki)</span>
              <span className="text-xs font-bold text-amber-700">
                {showTallyGuide ? "Zwiń ▲" : "Rozwiń ▼"}
              </span>
            </button>
            {showTallyGuide && (
              <div className="grid grid-cols-1 gap-3 border-t border-amber-200/80 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
                  <div className="font-extrabold text-slate-950">1. Utwórz w Tally.so</div>
                  <p className="text-slate-600">
                    Nazwij formularz wg schematu <code className="font-mono">Firma - Temat</code> (np.
                    <em> Norvil - Wycena Domu</em>). Użyj logiki warunkowej i pól wyliczeniowych.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
                  <div className="font-extrabold text-slate-950">2. Dodaj 3 ukryte pola</div>
                  <p className="text-slate-600">
                    Wpisz blok <code className="font-mono">/hidden</code> i dodaj:{" "}
                    <code className="font-mono font-bold">user_email</code>,{" "}
                    <code className="font-mono font-bold">company</code>,{" "}
                    <code className="font-mono font-bold">cfg_slug</code>. CalcuPDF uzupełni je sam!
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
                  <div className="font-extrabold text-slate-950">3. Podepnij tutaj w /admin</div>
                  <p className="text-slate-600">
                    Kliknij <strong>Publish → Copy link</strong> w Tally, wklej link powyżej, wybierz
                    kategorię i wpisz uprawnione e-maile Google klienta.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
                  <div className="font-extrabold text-slate-950">4. Zbieraj dane w 1 miejscu</div>
                  <p className="text-slate-600">
                    W Tally → <strong>Integrations</strong> podepnij Google Sheets lub e-mail - każde
                    zgłoszenie klienta od razu zapisze się z jego adresem Google.
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Search & filter bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={configQuery}
                onChange={(e) => setConfigQuery(e.target.value)}
                placeholder="Szukaj po nazwie, firmie, slug, ID Tally lub e-mailu..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Każdy silnik" },
                  { id: "tally", label: "Tally" },
                  { id: "builtin", label: "Moduł 3D" },
                ] as const
              ).map((ef) => (
                <button
                  key={ef.id}
                  type="button"
                  onClick={() => setEngineFilter(ef.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    engineFilter === ef.id
                      ? "bg-amber-500 text-slate-950"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {ef.label}
                </button>
              ))}
              <span className="mx-1 h-4 w-px bg-slate-200" />
              {(
                [
                  { id: "all", label: `Wszystkie (${configs.length})` },
                  { id: "active", label: `Aktywne (${stats.activeCfgs})` },
                  { id: "locked", label: `Zablokowane (${stats.lockedCfgs})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setConfigFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    configFilter === f.id
                      ? "bg-slate-950 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cards grid */}
          {filteredConfigs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs font-semibold text-slate-500">
              Brak konfiguratorów pasujących do filtra.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredConfigs.map((cfg) => (
                <article
                  key={cfg.id}
                  className={`flex flex-col justify-between rounded-2xl border border-l-4 bg-white p-5 shadow-xs space-y-3 ${
                    cfg.active
                      ? "border-slate-200 border-l-emerald-500"
                      : "border-slate-200 border-l-amber-500 opacity-90"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-[15px] font-extrabold text-slate-950">
                            {cfg.title}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                              cfg.active
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {cfg.active ? "● Aktywny" : "🔒 Zablokowany"}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                          <span className="font-bold text-indigo-700">
                            {cfg.clientCompany || "Klient B2B"}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                              (
                                CONFIGURATOR_CATEGORY_LABELS[cfg.category] ||
                                CONFIGURATOR_CATEGORY_LABELS.inne
                              ).colorCls
                            }`}
                          >
                            {
                              (
                                CONFIGURATOR_CATEGORY_LABELS[cfg.category] ||
                                CONFIGURATOR_CATEGORY_LABELS.inne
                              ).pl
                            }
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              cfg.engine === "tally"
                                ? "bg-slate-950 text-amber-300"
                                : "bg-indigo-100 text-indigo-800"
                            }`}
                          >
                            {cfg.engine === "tally" ? `Tally · ${cfg.tallyFormId}` : "Moduł 3D"}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 text-[10.5px] font-medium text-slate-400 tabular-nums">
                        {formatDateTime(cfg.updatedAt)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <code className="truncate font-mono text-[11px] text-slate-700">
                        /konfiguratory?private={cfg.slug}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyLink(cfg)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-900 hover:text-white cursor-pointer"
                      >
                        {copiedLinkId === cfg.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedLinkId === cfg.id ? "Skopiowano" : "Kopiuj link"}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {cfg.allowedEmails.map((em) => (
                        <span
                          key={em}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                        >
                          {em}
                        </span>
                      ))}
                    </div>

                    {cfg.notes && (
                      <p className="rounded-lg bg-amber-50/60 px-2.5 py-1.5 text-xs text-slate-700">
                        {cfg.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditConfigurator(cfg)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edytuj
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleRuleActive(cfg)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                          cfg.active
                            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                            : "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                        }`}
                      >
                        {cfg.active ? (
                          <>
                            <Lock className="h-3 w-3" />
                            Zablokuj
                          </>
                        ) : (
                          <>
                            <LockOpen className="h-3 w-3" />
                            Odblokuj
                          </>
                        )}
                      </button>
                      <Link
                        href={`/konfiguratory?private=${encodeURIComponent(cfg.slug)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
                      >
                        <Eye className="h-3 w-3" />
                        Podgląd
                      </Link>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteRule(cfg)}
                      className="inline-flex items-center gap-1 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Usuń konfigurator"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: TALLY SUBMISSIONS ==================== */}
      {activeTab === "submissions" && (
        <AdminTallySubmissionsTab
          submissions={submissions}
          onNotice={showNotice}
          onError={(msg) => setErrorMsg(msg)}
        />
      )}

      {/* ==================== TAB 4: CLOUD COMPANIES ==================== */}
      {activeTab === "companies" && (
        <section className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-950">
                Firmy zsynchronizowane w chmurze ({filteredCompanies.length})
              </h2>
              <p className="text-xs text-slate-500">
                Konta firm korzystające z synchronizacji Firebase Firestore (Brand Kit, doradcy,
                katalog usług).
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={companyQuery}
                onChange={(e) => setCompanyQuery(e.target.value)}
                placeholder="Szukaj po nazwie, NIP, e-mailu..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {filteredCompanies.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
              Brak firm spełniających kryteria lub wymagana aktualizacja reguł Firestore.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-3">Firma / E-mail</th>
                    <th className="py-2.5 pr-3">NIP</th>
                    <th className="py-2.5 pr-3">Doradcy</th>
                    <th className="py-2.5 pr-3">Katalog</th>
                    <th className="py-2.5 pr-3">Style</th>
                    <th className="py-2.5 pr-3">Rozmiar</th>
                    <th className="py-2.5 pr-3">Aktualizacja</th>
                    <th className="py-2.5 text-right">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCompanies.map((c) => (
                    <tr key={c.uid} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-slate-900">{c.companyName}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.contactEmail || c.uid.slice(0, 14) + "…"}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-slate-700">{c.companyNip}</td>
                      <td className="py-3 pr-3 tabular-nums font-semibold">{c.employeesCount}</td>
                      <td className="py-3 pr-3 tabular-nums">{c.catalogCount} poz.</td>
                      <td className="py-3 pr-3 tabular-nums">{c.savedStylesCount}</td>
                      <td className="py-3 pr-3 tabular-nums">{formatBytes(c.approxBytes)}</td>
                      <td className="py-3 pr-3 tabular-nums text-slate-500">
                        {formatDateTime(c.updatedAt)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedCompany(c)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Szczegóły
                          </button>
                          <button
                            type="button"
                            onClick={() => prefillConfiguratorFromCompany(c)}
                            className="rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                            title="Utwórz prywatny konfigurator dla tej firmy"
                          >
                            + Konfig.
                          </button>
                          <button
                            type="button"
                            disabled={deletingCompanyUid === c.uid}
                            onClick={() => void handleDeleteCompany(c)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                            title="Usuń dane firmy (RODO)"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 4: CLOUD STORAGE & SYNC ==================== */}
      {activeTab === "storage" && (
        <AdminCloudStorageTab
          adminUid={user.uid}
          adminEmail={user.email || ""}
          companies={companies}
          configs={configs}
          accessSettings={accessSettings}
          storageSummary={storageSummary}
          syncMode={syncMode}
          lastSyncAt={lastSyncAt}
          onSelectCompany={setSelectedCompany}
          onNotice={showNotice}
          onError={(msg) => setErrorMsg(msg)}
          onForceRefresh={loadAll}
        />
      )}

      {/* ==================== TAB 5Z: ACCESS & ROLES MANAGER (PHASE 23.1) ==================== */}
      {activeTab === "access_manager" && hasPerm("manage_invites") && (
        <AdminAccessManagerTab
          user={user}
          actorRole={serverPrincipal?.role}
          authDiag={serverAuthDiag}
          onNotice={showNotice}
          onRefreshPrincipal={() => verifyServerAccess(user, true)}
        />
      )}

      {/* ==================== SYSTEM SETTINGS: UNIFIED AI CONTROL CENTER (PHASE 23.2) ==================== */}
      {activeTab === "ai_control_center" &&
        (hasPerm("provider_manager") ||
          hasPerm("ai_runtime") ||
          hasPerm("assistant_access") ||
          hasPerm("ai_keys")) && (
          <AdminAiControlCenter
            user={user}
            permissions={serverPrincipal?.permissions ?? []}
            onNotice={showNotice}
          />
        )}

      {/* ==================== TAB 6: SYSTEM & RULES ==================== */}
      {activeTab === "system" && (
        <div className="space-y-5">
          {/* Health capabilities */}
          <section className="rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                <Activity className="h-5 w-5 text-sky-600" />
                Diagnostyka API (/api/health)
              </h2>
              {health && (
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  Uptime: {health.uptimeSec}s · Cache NBP: {health.cache?.nbp?.size ?? 0} · Cache
                  VAT: {health.cache?.vat?.size ?? 0}
                </span>
              )}
            </div>

            {!health ? (
              <p className="text-xs text-rose-700">
                Nie udało się pobrać stanu z <code className="font-mono">/api/health</code>.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(health.capabilities).map(([key, enabled]) => (
                  <div
                    key={key}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                      enabled
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-amber-200 bg-amber-50/70 text-amber-900"
                    }`}
                  >
                    <span className="truncate pr-2">{CAPABILITY_LABELS[key] || key}</span>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-extrabold">
                      {enabled ? "OK" : "OFF"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Firestore Rules */}
          <section className="rounded-2xl border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50/40 p-5 sm:p-6 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                  <Database className="h-5 w-5 text-amber-600" />
                  Reguły bezpieczeństwa Firebase Firestore (wersja z app_settings + lower())
                </h2>
                <p className="text-xs text-slate-600">
                  Wklej w <strong>Firebase Console → Firestore Database → Rules</strong> i kliknij{" "}
                  <strong>Publish</strong>. Plik w repozytorium:{" "}
                  <code className="font-mono">firestore.rules</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(FIRESTORE_SECURITY_RULES);
                  setRulesCopied(true);
                  showNotice("Skopiowano reguły Firestore!");
                  window.setTimeout(() => setRulesCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer"
              >
                {rulesCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {rulesCopied ? "Skopiowano!" : "Kopiuj reguły"}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-[11.5px] leading-relaxed text-amber-200">
              <code>{FIRESTORE_SECURITY_RULES}</code>
            </pre>
          </section>

          {/* Live Admin Audit Log */}
          <section className="rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-5 sm:p-6 shadow-xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                <History className="h-5 w-5 text-indigo-600" />
                Historia zmian administratora (Audit Log · {auditLogs.length})
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500">
                  Ostatnie 50 zdarzeń na żywo
                </span>
                {auditLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDialog({
                        title: "Wyczyść historię zmian",
                        message: "Czy wyczyścić całą historię zmian administratora (Audit Log) z Firestore?",
                        confirmLabel: "Wyczyść historię",
                        onConfirm: async () => {
                          try {
                            const count = await clearAdminAuditLog();
                            showNotice(`Wyczyszczono ${count} wpisów z historii Audit Log.`);
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error ? err.message : "Błąd czyszczenia historii."
                            );
                          }
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Wyczyść historię
                  </button>
                )}
              </div>
            </div>
            {auditLogs.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                Brak zapisanych zdarzeń - każda zmiana blokady, konfiguratora lub usunięcie RODO
                pojawi się tutaj automatycznie.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-extrabold text-slate-900">{log.target}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-slate-700">{log.details}</span>
                    </div>
                    <div className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                      {formatDateTime(log.createdAt)} · {log.actorEmail}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* External Consoles */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-3">
            <h2 className="text-base font-extrabold text-slate-950">Szybkie linki do konsol</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {EXTERNAL_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 hover:border-slate-900 hover:bg-white transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-950 group-hover:text-amber-700">
                      {item.label}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-slate-900" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
                </a>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== LIVE TALLY PREVIEW MODAL ==================== */}
      {previewTallyId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Podgląd formularza Tally"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-amber-400" />
                <span className="text-sm font-extrabold">
                  Podgląd na żywo Tally: <code className="font-mono text-amber-300">{previewTallyId}</code>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTallyId(null)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <iframe
                src={buildTallyEmbedUrl(previewTallyId, {
                  userEmail: user.email,
                  company: formClientCompany || "Podgląd Admina",
                  cfgSlug: formSlug || "preview",
                })}
                title={`Podgląd Tally ${previewTallyId}`}
                className="h-[680px] w-full rounded-xl border-0"
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== INSPECT COMPANY MODAL ==================== */}
      {selectedCompany && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Szczegóły firmy"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-950">
                  {selectedCompany.companyName}
                </h3>
                <p className="font-mono text-[11px] text-slate-500">
                  UID: {selectedCompany.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-slate-500">NIP</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900">
                  {selectedCompany.companyNip}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-slate-500">Rozmiar danych</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {formatBytes(selectedCompany.approxBytes)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-slate-500">E-mail</dt>
                <dd className="mt-0.5 truncate font-semibold text-slate-900">
                  {selectedCompany.contactEmail || "-"}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-slate-500">Telefon</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedCompany.contactPhone || "-"}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl bg-slate-50 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-slate-500">Adres siedziby</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedCompany.contactAddress || "-"}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-slate-200 p-2.5">
                <div className="text-base font-extrabold text-slate-950">
                  {selectedCompany.employeesCount}
                </div>
                <div className="text-[10.5px] text-slate-500">Doradcy</div>
              </div>
              <div className="rounded-xl border border-slate-200 p-2.5">
                <div className="text-base font-extrabold text-slate-950">
                  {selectedCompany.catalogCount}
                </div>
                <div className="text-[10.5px] text-slate-500">Pozycje katalogu</div>
              </div>
              <div className="rounded-xl border border-slate-200 p-2.5">
                <div className="text-base font-extrabold text-slate-950">
                  {selectedCompany.savedStylesCount}
                </div>
                <div className="text-[10.5px] text-slate-500">Style oferty</div>
              </div>
            </div>

            {selectedCompany.employeesNames.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Profile doradców
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCompany.employeesNames.map((name, i) => (
                    <span
                      key={`${name}-${i}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => prefillConfiguratorFromCompany(selectedCompany)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Utwórz konfigurator dla tej firmy
              </button>
              <button
                type="button"
                disabled={deletingCompanyUid === selectedCompany.uid}
                onClick={() => void handleDeleteCompany(selectedCompany)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Usuń dane (RODO)
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ==================== CONFIRMATION MODAL ==================== */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={confirmDialog.title}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-4.5 w-4.5" />
                </span>
                <h3 className="text-base font-extrabold text-slate-950">{confirmDialog.title}</h3>
              </div>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmDialog(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">{confirmDialog.message}</p>
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmDialog(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {confirmBusy && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
