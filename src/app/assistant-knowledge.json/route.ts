import { getAssistantKnowledge } from "@/lib/assistant/knowledge";

// Written to out/assistant-knowledge.json by the static export; the assistant's tools read it in the browser.
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await getAssistantKnowledge());
}
