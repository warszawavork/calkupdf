import {
  handleAgentConfirmPost,
  handleAgentMethodNotAllowed,
} from "@/lib/agentApiHandlers";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleAgentConfirmPost(req);
}

export async function GET() {
  return handleAgentMethodNotAllowed("POST");
}

export async function PUT() {
  return handleAgentMethodNotAllowed("POST");
}

export async function PATCH() {
  return handleAgentMethodNotAllowed("POST");
}

export async function DELETE() {
  return handleAgentMethodNotAllowed("POST");
}
