import {
  handleAdminKnowledgeConfigGet,
  handleAdminKnowledgeConfigPost,
  handleKnowledgeMethodNotAllowed,
} from "@/lib/knowledgeApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleAdminKnowledgeConfigGet(req);
}

export async function POST(req: Request) {
  return handleAdminKnowledgeConfigPost(req);
}

export async function PUT() {
  return handleKnowledgeMethodNotAllowed("GET, POST");
}

export async function PATCH() {
  return handleKnowledgeMethodNotAllowed("GET, POST");
}

export async function DELETE() {
  return handleKnowledgeMethodNotAllowed("GET, POST");
}
