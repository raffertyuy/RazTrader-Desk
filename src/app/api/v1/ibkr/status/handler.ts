import { errorResponse, successResponse } from "@/lib/api/responses";

interface IbkrStatusService {
  getStatus(signal?: AbortSignal): Promise<unknown>;
}

export function createIbkrStatusHandler(dependencies: {
  readonly service: IbkrStatusService;
}) {
  return async (request: Request): Promise<Response> => {
    try {
      return successResponse(await dependencies.service.getStatus(request.signal), { etag: false });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
