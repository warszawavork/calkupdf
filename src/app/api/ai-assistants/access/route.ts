import { handleAiAssistantsAccessGet } from "@/lib/aiAssistantsAccessHandler";

export async function GET(req: Request) {
  return handleAiAssistantsAccessGet(req);
}
