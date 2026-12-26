import {
  handleExtractKnowledgeTilesMethodNotAllowed,
  handleExtractKnowledgeTilesPost,
} from "@/lib/knowledgeTileExtractor";

export async function POST(req: Request) {
  return handleExtractKnowledgeTilesPost(req);
}

export async function GET() {
  return handleExtractKnowledgeTilesMethodNotAllowed();
}

export async function PUT() {
  return handleExtractKnowledgeTilesMethodNotAllowed();
}

export async function PATCH() {
  return handleExtractKnowledgeTilesMethodNotAllowed();
}

export async function DELETE() {
  return handleExtractKnowledgeTilesMethodNotAllowed();
}
