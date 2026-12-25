import {
  handleConversationsMethodNotAllowed,
  handleOwnerConversationDelete,
  handleOwnerConversationDetailGet,
  handleOwnerConversationPatch,
} from "@/lib/conversationApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { conversationId } = await context.params;
  return handleOwnerConversationDetailGet(req, conversationId);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { conversationId } = await context.params;
  return handleOwnerConversationPatch(req, conversationId);
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { conversationId } = await context.params;
  return handleOwnerConversationDelete(req, conversationId);
}

export async function POST() {
  return handleConversationsMethodNotAllowed("GET, PATCH, DELETE");
}

export async function PUT() {
  return handleConversationsMethodNotAllowed("GET, PATCH, DELETE");
}
