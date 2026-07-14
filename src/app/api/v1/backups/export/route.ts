import { createBackupExportHandler } from "@/app/api/v1/backups/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  try {
    return await createBackupExportHandler({ service: getCompositionRoot().backupService })();
  } catch (error) {
    return errorResponse(error);
  }
}
