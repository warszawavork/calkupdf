import {
  handleAgentMethodNotAllowed,
  handleOwnerCasesDelete,
  handleOwnerCasesGet,
  handleOwnerCasesPatch,
} from "@/lib/agentApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleOwnerCasesGet(req);
}

export async function PATCH(req: Request) {
  return handleOwnerCasesPatch(req);
}

export async function DELETE(req: Request) {
  return handleOwnerCasesDelete(req);
}

export async function POST() {
  return handleAgentMethodNotAllowed("GET, PATCH, DELETE");
}

export async function PUT() {
  return handleAgentMethodNotAllowed("GET, PATCH, DELETE");
}
