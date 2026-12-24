import {
  handleKnowledgeMethodNotAllowed,
  handleKnowledgeUploadPost,
} from "@/lib/knowledgeApiHandlers";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleKnowledgeUploadPost(req);
}

export async function GET() {
  return handleKnowledgeMethodNotAllowed("POST");
}

export async function PUT() {
  return handleKnowledgeMethodNotAllowed("POST");
}

export async function PATCH() {
  return handleKnowledgeMethodNotAllowed("POST");
}

export async function DELETE() {
  return handleKnowledgeMethodNotAllowed("POST");
}
