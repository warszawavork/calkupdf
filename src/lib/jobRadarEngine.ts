/**
 * AI Job Radar Engine (Admin-Only Career Scanner + Telegram Alerts)
 *
 * Uses official, open, zero-block public job JSON APIs (Remotive, Arbeitnow, RemoteOK)
 * with deterministic skill/role/salary scoring, deduplication, and direct Telegram dispatch.
 */

export type JobCurrency = "PLN" | "USD" | "EUR";
export type JobWorkMode = "remote" | "hybrid" | "onsite" | "any";
export type JobOfferStatus = "new" | "saved" | "applied" | "dismissed";

export type JobDeliveryMode = "instant_30m" | "daily_digest_12" | "both";

export interface JobRadarProfile {
  fullName: string;
  linkedinUrl: string;
  portfolioUrl: string;
  cvText: string;
  targetRoles: string[];
  skills: string[];
  requiredKeywords?: string[]; // 100% mandatory keywords in offer
  companyCareerUrls?: string[]; // Direct company /careers URLs to scan
  focusPolandEu?: boolean;
  minSalary: number;
  currency: JobCurrency;
  workMode: JobWorkMode;
  regions: string[]; // e.g. ["PL", "EU", "USA", "Worldwide"]
  excludedKeywords: string[];
  minMatchScore: number; // 0-100 threshold for Telegram & feed
  autoScanEnabled: boolean;
  telegramEnabled: boolean;
  deliveryMode?: JobDeliveryMode;
  digestHour?: string; // e.g. "12:00"
  useAiDeepScoring?: boolean;
  customTelegramChatId?: string;
  customTelegramBotToken?: string;
  updatedAt: string;
}

export interface JobRadarOffer {
  id: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  salaryText: string;
  source: "Remotive" | "Arbeitnow" | "RemoteOK";
  url: string;
  publishedAt: string;
  tags: string[];
  matchScore: number;
  matchedSkills: string[];
  reasonPl: string;
  status: JobOfferStatus;
  notifiedTelegram: boolean;
}

export interface RawFeedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  salaryText: string;
  source: "Remotive" | "Arbeitnow" | "RemoteOK";
  url: string;
  publishedAt: string;
  tags: string[];
  description: string;
}

export const DEFAULT_JOB_RADAR_PROFILE: JobRadarProfile = {
  fullName: "",
  linkedinUrl: "",
  portfolioUrl: "",
  cvText: "",
  targetRoles: ["Product Manager", "Project Manager", "Full-Stack Developer", "AI Specialist"],
  skills: ["TypeScript", "Next.js", "React", "AI", "SaaS", "Automation", "Cloudflare", "PDF"],
  requiredKeywords: [],
  companyCareerUrls: [],
  focusPolandEu: true,
  minSalary: 12000,
  currency: "PLN",
  workMode: "remote",
  regions: ["PL", "EU", "USA", "Worldwide"],
  excludedKeywords: ["intern", "staż", "junior", "unpaid"],
  minMatchScore: 55,
  autoScanEnabled: true,
  telegramEnabled: true,
  deliveryMode: "daily_digest_12",
  digestHour: "12:00",
  useAiDeepScoring: true,
  customTelegramChatId: "",
  customTelegramBotToken: "",
  updatedAt: new Date(0).toISOString(),
};

const KNOWN_SKILLS_DICTIONARY = [
  "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "Python", "SQL", "PostgreSQL",
  "Firebase", "Cloudflare", "AWS", "Docker", "Kubernetes", "Tailwind", "HTML", "CSS",
  "AI", "LLM", "OpenAI", "Gemini", "Automation", "n8n", "Make", "Zapier", "SaaS",
  "Product Management", "Project Management", "Agile", "Scrum", "Jira", "Figma", "UX", "UI",
  "SEO", "Marketing", "Sales", "B2B", "CRM", "HubSpot", "Construction", "CAD", "BIM",
  "AutoCAD", "Revit", "Architecture", "Logistics", "Finance", "Excel", "Power BI",
];

function norm(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function stableHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `job_${(h >>> 0).toString(36)}`;
}

/**
 * Extracts skills & suggested roles deterministically from uploaded CV / LinkedIn PDF text.
 */
export function extractProfileSignalsFromText(cvText: string): {
  detectedSkills: string[];
  suggestedRoles: string[];
} {
  const normalized = norm(cvText);
  const detectedSkills = KNOWN_SKILLS_DICTIONARY.filter((skill) => {
    const k = norm(skill);
    return k.length >= 2 && normalized.includes(k);
  });

  const roleMap: Array<{ pattern: RegExp; role: string }> = [
    { pattern: /product\s+manager|product\s+owner/, role: "Product Manager" },
    { pattern: /project\s+manager|kierownik\s+projekt/, role: "Project Manager" },
    { pattern: /full[\s-]?stack|next\.?js|react/, role: "Full-Stack Developer" },
    { pattern: /frontend|front[\s-]?end/, role: "Frontend Developer" },
    { pattern: /\bai\b|machine\s+learning|automation|llm/, role: "AI & Automation Specialist" },
    { pattern: /sales|business\s+development|b2b/, role: "B2B Sales / Business Development" },
    { pattern: /architect|budow|cad|revit|bim/, role: "Construction / Modular Project Specialist" },
    { pattern: /seo|growth|marketing/, role: "Growth & SEO Specialist" },
  ];

  const suggestedRoles = roleMap
    .filter((entry) => entry.pattern.test(normalized))
    .map((entry) => entry.role);

  return {
    detectedSkills: detectedSkills.slice(0, 18),
    suggestedRoles: suggestedRoles.slice(0, 6),
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "CalcuPDF-JobRadar/1.0 (+https://calcupdf.com)",
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicJobFeeds(): Promise<RawFeedJob[]> {
  const [remotiveRaw, arbeitnowRaw, remoteOkRaw] = await Promise.all([
    fetchJsonWithTimeout("https://remotive.com/api/remote-jobs?limit=45"),
    fetchJsonWithTimeout("https://www.arbeitnow.com/api/job-board-api"),
    fetchJsonWithTimeout("https://remoteok.com/api"),
  ]);

  const out: RawFeedJob[] = [];

  // 1. Remotive (USA / Worldwide Remote)
  if (remotiveRaw && typeof remotiveRaw === "object" && Array.isArray((remotiveRaw as { jobs?: unknown[] }).jobs)) {
    const jobs = (remotiveRaw as { jobs: Array<Record<string, unknown>> }).jobs;
    for (const j of jobs.slice(0, 45)) {
      const title = String(j.title ?? "").trim();
      const company = String(j.company_name ?? "").trim();
      const url = String(j.url ?? "").trim();
      if (!title || !url) continue;
      out.push({
        id: stableHash(`remotive:${url}`),
        title,
        company: company || "Unknown",
        location: String(j.candidate_required_location ?? "Worldwide Remote"),
        remote: true,
        salaryText: String(j.salary ?? "").trim() || "Do ustalenia",
        source: "Remotive",
        url,
        publishedAt: String(j.publication_date ?? new Date().toISOString()),
        tags: Array.isArray(j.tags) ? j.tags.map((t) => String(t)).slice(0, 8) : [],
        description: String(j.description ?? "").replace(/<[^>]+>/g, " ").slice(0, 900),
      });
    }
  }

  // 2. Arbeitnow (EU / PL / Remote)
  if (arbeitnowRaw && typeof arbeitnowRaw === "object" && Array.isArray((arbeitnowRaw as { data?: unknown[] }).data)) {
    const jobs = (arbeitnowRaw as { data: Array<Record<string, unknown>> }).data;
    for (const j of jobs.slice(0, 45)) {
      const title = String(j.title ?? "").trim();
      const company = String(j.company_name ?? "").trim();
      const url = String(j.url ?? "").trim();
      if (!title || !url) continue;
      const createdAt = typeof j.created_at === "number"
        ? new Date(j.created_at * 1000).toISOString()
        : new Date().toISOString();
      out.push({
        id: stableHash(`arbeitnow:${url}`),
        title,
        company: company || "Unknown",
        location: String(j.location ?? "Europe"),
        remote: Boolean(j.remote),
        salaryText: "Do ustalenia",
        source: "Arbeitnow",
        url,
        publishedAt: createdAt,
        tags: Array.isArray(j.tags) ? j.tags.map((t) => String(t)).slice(0, 8) : [],
        description: String(j.description ?? "").replace(/<[^>]+>/g, " ").slice(0, 900),
      });
    }
  }

  // 3. RemoteOK (Global / USA with salaries)
  if (Array.isArray(remoteOkRaw)) {
    for (const item of remoteOkRaw.slice(1, 46)) {
      if (!item || typeof item !== "object") continue;
      const j = item as Record<string, unknown>;
      const title = String(j.position ?? "").trim();
      const company = String(j.company ?? "").trim();
      const url = String(j.url ?? "").trim();
      if (!title || !url) continue;
      const salMin = Number(j.salary_min || 0);
      const salMax = Number(j.salary_max || 0);
      const salaryText =
        salMin > 0 && salMax > 0
          ? `$${Math.round(salMin / 1000)}k - $${Math.round(salMax / 1000)}k / yr`
          : salMin > 0
            ? `od $${Math.round(salMin / 1000)}k / yr`
            : "Do ustalenia";
      out.push({
        id: stableHash(`remoteok:${url}`),
        title,
        company: company || "Unknown",
        location: String(j.location ?? "Worldwide Remote") || "Worldwide Remote",
        remote: true,
        salaryText,
        source: "RemoteOK",
        url,
        publishedAt: String(j.date ?? new Date().toISOString()),
        tags: Array.isArray(j.tags) ? j.tags.map((t) => String(t)).slice(0, 8) : [],
        description: String(j.description ?? "").replace(/<[^>]+>/g, " ").slice(0, 900),
      });
    }
  }

  return out;
}

export function scoreJobAgainstProfile(
  job: RawFeedJob,
  profile: JobRadarProfile
): JobRadarOffer | null {
  const hayTitle = norm(job.title);
  const hayFull = norm(`${job.title} ${job.company} ${job.tags.join(" ")} ${job.description}`);

  // Hard 100% mandatory keywords check
  const mandatory = (profile.requiredKeywords ?? []).map((k) => norm(k.trim())).filter((k) => k.length >= 2);
  if (mandatory.length > 0) {
    const allPresent = mandatory.every((kw) => hayFull.includes(kw));
    if (!allPresent) return null;
  }

  // Hard exclude filter
  for (const ex of profile.excludedKeywords) {
    const cleanEx = norm(ex.trim());
    if (cleanEx.length >= 2 && hayTitle.includes(cleanEx)) {
      return null;
    }
  }

  // Poland & Central Europe priority bonus
  const locNorm = norm(`${job.location} ${job.source}`);
  const isPlOrEu = /(poland|polska|warsaw|warszawa|krakow|wroclaw|gdansk|poznan|europe|eu|emea|germany|czech|arbeitnow|worldwide)/.test(locNorm);
  if (profile.focusPolandEu && !isPlOrEu && !job.remote) {
    return null;
  }

  // Work mode filter
  if (profile.workMode === "remote" && !job.remote && !norm(job.location).includes("remote")) {
    return null;
  }

  let score = 20; // Base score for passing hard filters

  // 1. Role title match (+40 pts)
  let roleHit = "";
  for (const role of profile.targetRoles) {
    const tokens = norm(role)
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) continue;
    const matchedTokens = tokens.filter((t) => hayTitle.includes(t));
    if (matchedTokens.length === tokens.length) {
      score += 42;
      roleHit = role;
      break;
    } else if (matchedTokens.length > 0) {
      score += 24;
      roleHit = role;
      break;
    }
  }

  // 2. Skill overlap (+32 pts max)
  const matchedSkills: string[] = [];
  for (const skill of profile.skills) {
    const cleanSkill = norm(skill.trim());
    if (cleanSkill.length >= 2 && hayFull.includes(cleanSkill)) {
      matchedSkills.push(skill.trim());
    }
  }
  score += Math.min(32, matchedSkills.length * 8);

  // 3. Remote & salary transparency bonus (+8 pts)
  if (job.remote) score += 4;
  if (job.salaryText && job.salaryText !== "Do ustalenia") score += 4;

  const finalScore = Math.min(99, Math.max(10, Math.round(score)));
  const reasonParts: string[] = [];
  if (roleHit) reasonParts.push(`Rola: ${roleHit}`);
  if (matchedSkills.length > 0) {
    reasonParts.push(`Umiejętności: ${matchedSkills.slice(0, 4).join(", ")}`);
  }
  if (job.remote) reasonParts.push("Zdalnie");

  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    remote: job.remote,
    salaryText: job.salaryText,
    source: job.source,
    url: job.url,
    publishedAt: job.publishedAt,
    tags: job.tags,
    matchScore: finalScore,
    matchedSkills,
    reasonPl: reasonParts.join(" · ") || "Dopasowanie ogólne z feedu",
    status: "new",
    notifiedTelegram: false,
  };
}

export async function sendJobDigestToTelegram(
  offers: JobRadarOffer[],
  tgToken: string,
  tgChatId: string,
  digestLabel = "12:00"
): Promise<boolean> {
  if (!tgToken || !tgChatId || offers.length === 0) return false;
  const top = offers.slice(0, 8);
  const header = [
    `📦 *Codzienna paczka ofert pracy (${digestLabel})*`,
    `Znaleziono *${offers.length}* dopasowanych ofert:`,
    ``,
  ];
  const body = top.map(
    (o, i) =>
      `${i + 1}. *${o.title}* (${o.matchScore}%)\n🏢 ${o.company} · 💰 ${o.salaryText} · 📍 ${o.location}\n🔗 ${o.url}`
  );
  const text = [...header, ...body].join("\n\n").slice(0, 3900);

  try {
    const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: tgChatId,
        text,
        parse_mode: "Markdown",
        disable_web_page_preview: true,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendJobOfferToTelegram(
  offer: JobRadarOffer,
  tgToken: string,
  tgChatId: string
): Promise<boolean> {
  if (!tgToken || !tgChatId) return false;
  const lines = [
    `🎯 *Nowa oferta pracy (${offer.matchScore}% dopasowania)*`,
    ``,
    `*${offer.title}*`,
    `🏢 Firma: ${offer.company}`,
    `💰 Widełki: ${offer.salaryText}`,
    `📍 Lokalizacja: ${offer.location}${offer.remote ? " (Zdalnie)" : ""}`,
    `🔎 Źródło: ${offer.source}`,
    offer.matchedSkills.length > 0
      ? `✅ Pasujące: ${offer.matchedSkills.slice(0, 6).join(", ")}`
      : "",
    ``,
    `🔗 Aplikuj: ${offer.url}`,
  ].filter(Boolean);

  try {
    const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: tgChatId,
        text: lines.join("\n"),
        parse_mode: "Markdown",
        disable_web_page_preview: false,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
