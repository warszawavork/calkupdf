import {
  handleAiRuntimeMethodNotAllowed,
  handleAssistantPublishGet,
  handleAssistantPublishPost,
} from "@/lib/aiRuntimeApiHandlers";

export async function GET(req: Request) {
  return handleAssistantPublishGet(req);
}

export async function POST(req: Request) {
  return handleAssistantPublishPost(req);
}

export async function PUT() {
  return handleAiRuntimeMethodNotAllowed("GET, POST");
}

export async function PATCH() {
  return handleAiRuntimeMethodNotAllowed("GET, POST");
}

export async function DELETE() {
  return handleAiRuntimeMethodNotAllowed("GET, POST");
}
