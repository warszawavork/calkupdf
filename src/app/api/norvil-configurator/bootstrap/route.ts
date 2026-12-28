import {
  handleNorvilBootstrapGet,
  handleNorvilMethodNotAllowed,
} from "@/lib/norvil/norvilAccessHandler";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleNorvilBootstrapGet(req);
}

export async function POST() {
  return handleNorvilMethodNotAllowed("GET");
}

export async function PUT() {
  return handleNorvilMethodNotAllowed("GET");
}

export async function PATCH() {
  return handleNorvilMethodNotAllowed("GET");
}

export async function DELETE() {
  return handleNorvilMethodNotAllowed("GET");
}
