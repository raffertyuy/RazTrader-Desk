import { getDefaultIbkrDiagnosticsService } from "@/application/services/ibkr-diagnostics-service";
import { getCompositionRoot } from "@/infrastructure/composition-root";

import { createIbkrStatusHandler } from "./handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  getCompositionRoot();
  return createIbkrStatusHandler({ service: getDefaultIbkrDiagnosticsService() })(request);
}
