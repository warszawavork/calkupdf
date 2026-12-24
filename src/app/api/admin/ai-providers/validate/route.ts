import {
  handleAdminProvidersMethodNotAllowed,
  handleAdminProviderValidatePost,
} from "@/lib/aiProviderAdminHandler";

export async function POST(req: Request) {
  return handleAdminProviderValidatePost(req);
}

export function GET() {
  return handleAdminProvidersMethodNotAllowed("POST");
}

export function PUT() {
  return handleAdminProvidersMethodNotAllowed("POST");
}

export function PATCH() {
  return handleAdminProvidersMethodNotAllowed("POST");
}

export function DELETE() {
  return handleAdminProvidersMethodNotAllowed("POST");
}
