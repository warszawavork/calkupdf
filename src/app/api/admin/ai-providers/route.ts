import {
  handleAdminProvidersGet,
  handleAdminProvidersMethodNotAllowed,
} from "@/lib/aiProviderAdminHandler";

export async function GET(req: Request) {
  return handleAdminProvidersGet(req);
}

export function POST() {
  return handleAdminProvidersMethodNotAllowed("GET");
}

export function PUT() {
  return handleAdminProvidersMethodNotAllowed("GET");
}

export function PATCH() {
  return handleAdminProvidersMethodNotAllowed("GET");
}

export function DELETE() {
  return handleAdminProvidersMethodNotAllowed("GET");
}
