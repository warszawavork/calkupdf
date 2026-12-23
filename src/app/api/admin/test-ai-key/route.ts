import {
  handleAdminTestAiKeyGet,
  handleAdminTestAiKeyMethodNotAllowed,
  handleAdminTestAiKeyPost,
} from "@/lib/adminTestAiKeyHandler";

export async function GET(req: Request) {
  return handleAdminTestAiKeyGet(req);
}

export async function POST(req: Request) {
  return handleAdminTestAiKeyPost(req);
}

export function PUT() {
  return handleAdminTestAiKeyMethodNotAllowed();
}

export function PATCH() {
  return handleAdminTestAiKeyMethodNotAllowed();
}

export function DELETE() {
  return handleAdminTestAiKeyMethodNotAllowed();
}
