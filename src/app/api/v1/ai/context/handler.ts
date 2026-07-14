import { errorResponse } from "@/lib/api/responses";

export function createAiContextHandler(dependencies: {
  readonly service: { generate(): Promise<unknown> };
}): () => Promise<Response> {
  return async () => {
    try {
      const document = await dependencies.service.generate();
      return Response.json(document, {
        headers: {
          "cache-control": "no-store",
          "content-type": "application/json; charset=utf-8",
          "x-content-type-options": "nosniff",
        },
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
