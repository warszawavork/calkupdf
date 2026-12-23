import {
  handleTallyWebhookMethodNotAllowed,
  handleTallyWebhookPost,
} from "@/lib/tallyWebhookHandler";

export async function POST(req: Request) {
  return handleTallyWebhookPost(req);
}

export function GET() {
  return handleTallyWebhookMethodNotAllowed();
}

export function PUT() {
  return handleTallyWebhookMethodNotAllowed();
}

export function PATCH() {
  return handleTallyWebhookMethodNotAllowed();
}

export function DELETE() {
  return handleTallyWebhookMethodNotAllowed();
}
