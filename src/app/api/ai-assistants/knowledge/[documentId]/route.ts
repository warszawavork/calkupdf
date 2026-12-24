import {
  handleKnowledgeDocumentDelete,
  handleKnowledgeDocumentPatch,
  handleKnowledgeMethodNotAllowed,
} from "@/lib/knowledgeApiHandlers";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const { documentId } = await context.params;
  return handleKnowledgeDocumentPatch(req, documentId);
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const { documentId } = await context.params;
  return handleKnowledgeDocumentDelete(req, documentId);
}

export async function GET() {
  return handleKnowledgeMethodNotAllowed("PATCH, DELETE");
}

export async function POST() {
  return handleKnowledgeMethodNotAllowed("PATCH, DELETE");
}

export async function PUT() {
  return handleKnowledgeMethodNotAllowed("PATCH, DELETE");
}
