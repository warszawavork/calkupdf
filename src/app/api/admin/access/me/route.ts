import {
  handleAccessMeGet,
  handleAccessMethodNotAllowed,
} from "@/lib/accessApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleAccessMeGet(req);
}

export async function POST() {
  return handleAccessMethodNotAllowed("GET");
}

export async function PUT() {
  return handleAccessMethodNotAllowed("GET");
}

export async function PATCH() {
  return handleAccessMethodNotAllowed("GET");
}

export async function DELETE() {
  return handleAccessMethodNotAllowed("GET");
}
