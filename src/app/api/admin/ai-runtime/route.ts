import {
  handleAdminRuntimeGet,
  handleAdminRuntimePost,
  handleAiRuntimeMethodNotAllowed,
} from "@/lib/aiRuntimeApiHandlers";

export async function GET(req: Request) {
  return handleAdminRuntimeGet(req);
}

export async function POST(req: Request) {
  return handleAdminRuntimePost(req);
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
