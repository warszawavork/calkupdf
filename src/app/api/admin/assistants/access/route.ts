import {
  handleAdminAssistantAccessGet,
  handleAdminAssistantAccessPost,
  handleAssistantMethodNotAllowed,
} from "@/lib/assistantApiHandlers";

export async function GET(req: Request) {
  return handleAdminAssistantAccessGet(req);
}

export async function POST(req: Request) {
  return handleAdminAssistantAccessPost(req);
}

export async function PUT() {
  return handleAssistantMethodNotAllowed("GET, POST");
}

export async function DELETE() {
  return handleAssistantMethodNotAllowed("GET, POST");
}
