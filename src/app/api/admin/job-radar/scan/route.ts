import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  DEFAULT_JOB_RADAR_PROFILE,
  fetchPublicJobFeeds,
  scoreJobAgainstProfile,
  sendJobDigestToTelegram,
  sendJobOfferToTelegram,
  type JobRadarOffer,
  type JobRadarProfile,
} from "@/lib/jobRadarEngine";

export const dynamic = "force-dynamic";

interface ScanRequestBody {
  profile?: Partial<JobRadarProfile>;
  seenIds?: string[];
  sendTelegram?: boolean;
  sendAsDigest?: boolean;
  digestOffers?: JobRadarOffer[];
  maxResults?: number;
}

export async function POST(req: Request) {
  // Allow either authenticated Admin Bearer token OR internal Cloudflare Cron secret
  const cronSecret = process.env.CRON_SECRET?.trim();
  const reqCronHeader = req.headers.get("x-calcupdf-cron-secret")?.trim();
  const isAuthorizedCron = Boolean(cronSecret && reqCronHeader && reqCronHeader === cronSecret);

  if (!isAuthorizedCron) {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }
  }

  let body: ScanRequestBody = {};
  try {
    body = (await req.json()) as ScanRequestBody;
  } catch {
    body = {};
  }

  const profile: JobRadarProfile = {
    ...DEFAULT_JOB_RADAR_PROFILE,
    ...(body.profile ?? {}),
    targetRoles: Array.isArray(body.profile?.targetRoles)
      ? body.profile.targetRoles.filter(Boolean)
      : DEFAULT_JOB_RADAR_PROFILE.targetRoles,
    skills: Array.isArray(body.profile?.skills)
      ? body.profile.skills.filter(Boolean)
      : DEFAULT_JOB_RADAR_PROFILE.skills,
    excludedKeywords: Array.isArray(body.profile?.excludedKeywords)
      ? body.profile.excludedKeywords.filter(Boolean)
      : DEFAULT_JOB_RADAR_PROFILE.excludedKeywords,
    minMatchScore:
      typeof body.profile?.minMatchScore === "number"
        ? Math.min(95, Math.max(20, body.profile.minMatchScore))
        : DEFAULT_JOB_RADAR_PROFILE.minMatchScore,
  };

  const seenSet = new Set<string>(Array.isArray(body.seenIds) ? body.seenIds : []);
  const rawJobs = await fetchPublicJobFeeds();

  const scored: JobRadarOffer[] = [];
  for (const job of rawJobs) {
    if (seenSet.has(job.id)) continue;
    const result = scoreJobAgainstProfile(job, profile);
    if (result && result.matchScore >= profile.minMatchScore) {
      scored.push(result);
    }
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);
  const maxResults = Math.min(25, Math.max(1, Number(body.maxResults ?? 15)));
  const topNewOffers = scored.slice(0, maxResults);

  // Dispatch every new matching offer (or daily 12:00 digest packet) to Telegram
  const shouldSendTelegram =
    body.sendTelegram !== false && profile.telegramEnabled !== false;
  const tgToken =
    profile.customTelegramBotToken?.trim() ||
    process.env.TELEGRAM_BOT_TOKEN?.trim() ||
    "";
  const tgChatId =
    profile.customTelegramChatId?.trim() ||
    process.env.TELEGRAM_CHAT_ID?.trim() ||
    "";

  let telegramSentCount = 0;
  let telegramWarning: string | null = null;

  if (body.sendAsDigest) {
    const packet =
      Array.isArray(body.digestOffers) && body.digestOffers.length > 0
        ? body.digestOffers
        : topNewOffers;
    if (!tgToken || !tgChatId) {
      telegramWarning =
        "Brak tokenu lub Chat ID Telegrama (uzupełnij w Ustawieniach Radaru lub Cloudflare).";
    } else if (packet.length > 0) {
      const ok = await sendJobDigestToTelegram(
        packet,
        tgToken,
        tgChatId,
        profile.digestHour || "12:00"
      );
      if (ok) telegramSentCount = packet.length;
    }
  } else if (shouldSendTelegram && topNewOffers.length > 0) {
    if (!tgToken || !tgChatId) {
      telegramWarning =
        "Brak TELEGRAM_BOT_TOKEN lub TELEGRAM_CHAT_ID w zmiennych Cloudflare Workers.";
    } else {
      for (const offer of topNewOffers.slice(0, 5)) {
        const sent = await sendJobOfferToTelegram(offer, tgToken, tgChatId);
        if (sent) {
          offer.notifiedTelegram = true;
          telegramSentCount += 1;
        }
      }
    }
  }

  return NextResponse.json({
    ok: true,
    scannedCount: rawJobs.length,
    matchedCount: scored.length,
    newOffers: topNewOffers,
    telegramSentCount,
    telegramWarning,
    scannedAt: new Date().toISOString(),
  });
}
