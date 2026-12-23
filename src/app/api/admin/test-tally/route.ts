import { handleAdminTestTallyPost } from "@/lib/adminTestTallyHandler";
import { methodNotAllowedResponse } from "@/lib/apiSecurity";

const ALLOWED_METHODS = ["POST"] as const;

export async function POST(req: Request) {
  return handleAdminTestTallyPost(req);
}

export function GET() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function PUT() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function PATCH() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function DELETE() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}
