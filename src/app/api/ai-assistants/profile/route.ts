import {
  handleAssistantMethodNotAllowed,
  handleAssistantProfileGet,
  handleAssistantProfilePatch,
  handleAssistantProfilePost,
} from "@/lib/assistantApiHandlers";

export async function GET(req: Request) {
  return handleAssistantProfileGet(req);
}

export async function POST(req: Request) {
  return handleAssistantProfilePost(req);
}

export async function PATCH(req: Request) {
  return handleAssistantProfilePatch(req);
}

export async function PUT() {
  return handleAssistantMethodNotAllowed("GET, POST, PATCH");
}

export async function DELETE() {
  return handleAssistantMethodNotAllowed("GET, POST, PATCH");
}
