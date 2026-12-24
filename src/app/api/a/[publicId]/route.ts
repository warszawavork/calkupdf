import {
  handleAiRuntimeMethodNotAllowed,
  handlePublicAssistantMetaGet,
} from "@/lib/aiRuntimeApiHandlers";

export async function GET(
  req: Request,
  context: { params: Promise<{ publicId: string }> }
) {
  const { publicId } = await context.params;
  return handlePublicAssistantMetaGet(req, publicId);
}

export async function POST() {
  return handleAiRuntimeMethodNotAllowed("GET");
}

export async function PUT() {
  return handleAiRuntimeMethodNotAllowed("GET");
}

export async function PATCH() {
  return handleAiRuntimeMethodNotAllowed("GET");
}

export async function DELETE() {
  return handleAiRuntimeMethodNotAllowed("GET");
}
