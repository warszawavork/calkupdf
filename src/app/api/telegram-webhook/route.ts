import {
  handleTelegramWebhookMethodNotAllowed,
  handleTelegramWebhookPost,
} from "@/lib/telegramWebhookHandler";
import { resolveTelegramIdempotencyStore } from "@/lib/telegramIdempotencyAdapter";

export async function POST(req: Request) {
  const durableStore = await resolveTelegramIdempotencyStore();
  return handleTelegramWebhookPost(req, { durableStore });
}

export function GET() {
  return handleTelegramWebhookMethodNotAllowed();
}

export function PUT() {
  return handleTelegramWebhookMethodNotAllowed();
}

export function PATCH() {
  return handleTelegramWebhookMethodNotAllowed();
}

export function DELETE() {
  return handleTelegramWebhookMethodNotAllowed();
}
