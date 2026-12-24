import {
  handleAccessInvitesDelete,
  handleAccessInvitesGet,
  handleAccessInvitesPatch,
  handleAccessInvitesPost,
  handleAccessMethodNotAllowed,
} from "@/lib/accessApiHandlers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleAccessInvitesGet(req);
}

export async function POST(req: Request) {
  return handleAccessInvitesPost(req);
}

export async function PATCH(req: Request) {
  return handleAccessInvitesPatch(req);
}

export async function DELETE(req: Request) {
  return handleAccessInvitesDelete(req);
}

export async function PUT() {
  return handleAccessMethodNotAllowed("GET, POST, PATCH, DELETE");
}
