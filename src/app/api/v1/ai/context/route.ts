import { createAiContextHandler } from "@/app/api/v1/ai/context/handler";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  try {
    return await createAiContextHandler({ service: getCompositionRoot().aiContextService })();
  } catch (error) {
    return errorResponse(error);
  }
}
