import {
  handleAgentMethodNotAllowed,
  handleAgentToolExecutePost,
  handleAgentToolSettingsGet,
  handleAgentToolSettingsPatch,
} from "@/lib/agentApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleAgentToolSettingsGet(req);
}

export async function POST(req: Request) {
  return handleAgentToolExecutePost(req);
}

export async function PATCH(req: Request) {
  return handleAgentToolSettingsPatch(req);
}

export async function PUT() {
  return handleAgentMethodNotAllowed("GET, POST, PATCH");
}

export async function DELETE() {
  return handleAgentMethodNotAllowed("GET, POST, PATCH");
}
