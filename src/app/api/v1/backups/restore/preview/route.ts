import { createBackupRestorePreviewHandler } from "@/app/api/v1/backups/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    const root = getCompositionRoot();
    return await createBackupRestorePreviewHandler({
      service: root.backupService,
    })(request);
  } catch (error) {
    return errorResponse(error);
  }
}
