import {
  handleConversationsMethodNotAllowed,
  handleOwnerConversationsGet,
} from "@/lib/conversationApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleOwnerConversationsGet(req);
}

export async function POST() {
  return handleConversationsMethodNotAllowed("GET");
}

export async function PUT() {
  return handleConversationsMethodNotAllowed("GET");
}

export async function PATCH() {
  return handleConversationsMethodNotAllowed("GET");
}

export async function DELETE() {
  return handleConversationsMethodNotAllowed("GET");
}
