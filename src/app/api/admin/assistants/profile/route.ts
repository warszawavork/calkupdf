import {
  handleAdminAssistantProfileGet,
  handleAssistantMethodNotAllowed,
} from "@/lib/assistantApiHandlers";

export async function GET(req: Request) {
  return handleAdminAssistantProfileGet(req);
}

export async function POST() {
  return handleAssistantMethodNotAllowed("GET");
}

export async function DELETE() {
  return handleAssistantMethodNotAllowed("GET");
}
