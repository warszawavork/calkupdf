import {
  extractBearerToken,
  requireAdminAuth,
  verifyFirebaseIdToken,
} from "@/lib/adminAuth";

export async function authorizeBlnAgentRequest(
  req: Request
): Promise<{ ok: true; email?: string; isAdmin: boolean } | { ok: false; status: number; error: string }> {
  const adminCheck = await requireAdminAuth(req);
  if (adminCheck.ok) {
    return { ok: true, email: adminCheck.admin.email || undefined, isAdmin: true };
  }

  const familyRaw = (process.env.BLN_AGENT_FAMILY_EMAILS || "").trim();
  if (!familyRaw) {
    return { ok: false, status: adminCheck.status, error: adminCheck.error };
  }

  const allowedEmails = new Set(
    familyRaw
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );

  const token = extractBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, error: "Wymagane logowanie." };
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "calcupdf-d0a22"
  ).trim();

  const verified = await verifyFirebaseIdToken(token, projectId);
  if (!verified.ok) {
    return { ok: false, status: 401, error: "Sesja wygasła lub token jest nieprawidłowy. Zaloguj się ponownie." };
  }

  if (!verified.claims.emailVerified) {
    return { ok: false, status: 403, error: "Konto wymaga zweryfikowanego adresu e-mail." };
  }

  const email = (verified.claims.email || "").toLowerCase();
  if (email && allowedEmails.has(email)) {
    return { ok: true, email, isAdmin: false };
  }

  return { ok: false, status: 403, error: "Brak dostępu do BLN Agent dla tego konta." };
}
