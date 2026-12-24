import {
  handleControlCenterMethodNotAllowed,
  handleTestLisekPost,
} from "@/lib/aiControlCenterHandlers";

export async function POST(req: Request) {
  return handleTestLisekPost(req);
}

export function GET() {
  return handleControlCenterMethodNotAllowed("POST");
}

export function PUT() {
  return handleControlCenterMethodNotAllowed("POST");
}

export function PATCH() {
  return handleControlCenterMethodNotAllowed("POST");
}

export function DELETE() {
  return handleControlCenterMethodNotAllowed("POST");
}
