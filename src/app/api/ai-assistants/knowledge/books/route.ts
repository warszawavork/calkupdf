import {
  handleKnowledgeBooksDelete,
  handleKnowledgeBooksGet,
  handleKnowledgeBooksMethodNotAllowed,
  handleKnowledgeBooksPatch,
  handleKnowledgeBooksPost,
} from "@/lib/knowledgeBooksApiHandler";

export async function GET(req: Request) {
  return handleKnowledgeBooksGet(req);
}

export async function POST(req: Request) {
  return handleKnowledgeBooksPost(req);
}

export async function PATCH(req: Request) {
  return handleKnowledgeBooksPatch(req);
}

export async function DELETE(req: Request) {
  return handleKnowledgeBooksDelete(req);
}

export async function PUT() {
  return handleKnowledgeBooksMethodNotAllowed();
}
