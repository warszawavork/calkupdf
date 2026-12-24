import {
  handleControlCenterGet,
  handleControlCenterMethodNotAllowed,
  handleControlCenterPatch,
} from "@/lib/aiControlCenterHandlers";

export async function GET(req: Request) {
  return handleControlCenterGet(req);
}

export async function PATCH(req: Request) {
  return handleControlCenterPatch(req);
}

export function POST() {
  return handleControlCenterMethodNotAllowed("GET, PATCH");
}

export function PUT() {
  return handleControlCenterMethodNotAllowed("GET, PATCH");
}

export function DELETE() {
  return handleControlCenterMethodNotAllowed("GET, PATCH");
}
