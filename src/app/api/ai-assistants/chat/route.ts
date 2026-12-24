import {
  handleAiRuntimeMethodNotAllowed,
  handleAssistantChatPost,
} from "@/lib/aiRuntimeApiHandlers";

export async function POST(req: Request) {
  return handleAssistantChatPost(req);
}

export async function GET() {
  return handleAiRuntimeMethodNotAllowed("POST");
}

export async function PUT() {
  return handleAiRuntimeMethodNotAllowed("POST");
}

export async function PATCH() {
  return handleAiRuntimeMethodNotAllowed("POST");
}

export async function DELETE() {
  return handleAiRuntimeMethodNotAllowed("POST");
}
