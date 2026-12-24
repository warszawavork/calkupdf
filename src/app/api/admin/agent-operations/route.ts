import {
  handleAdminAgentOpsGet,
  handleAdminAgentOpsPost,
  handleAgentMethodNotAllowed,
} from "@/lib/agentApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleAdminAgentOpsGet(req);
}

export async function POST(req: Request) {
  return handleAdminAgentOpsPost(req);
}

export async function PUT() {
  return handleAgentMethodNotAllowed("GET, POST");
}

export async function PATCH() {
  return handleAgentMethodNotAllowed("GET, POST");
}

export async function DELETE() {
  return handleAgentMethodNotAllowed("GET, POST");
}
