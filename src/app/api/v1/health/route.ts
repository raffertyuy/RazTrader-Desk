import packageMetadata from "../../../../../package.json";

import { errorResponse, successResponse } from "@/lib/api/responses";
import { AppError } from "@/lib/api/errors";
import { getProcessDatabaseClient } from "@/infrastructure/db/client";
import { loadConfig } from "@/lib/config/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const config = loadConfig();
    const client = getProcessDatabaseClient({ databaseUrl: config.databaseUrl });
    const schemaVersion = Number(client.sqlite.pragma("user_version", { simple: true }));
    const integrity = client.sqlite.pragma("quick_check", { simple: true });
    const ready = integrity === "ok";
    return successResponse(
      {
        status: ready ? "READY" : "DEGRADED",
        database: ready ? "READY" : "UNAVAILABLE",
        schemaVersion: Math.max(1, schemaVersion),
        appVersion: packageMetadata.version,
        localOnly: true,
      },
      { status: ready ? 200 : 503, etag: false },
    );
  } catch (error) {
    return errorResponse(
      new AppError({
        code: "DATABASE_UNAVAILABLE",
        status: 503,
        message: "The local database is not ready.",
        retryable: true,
        cause: error,
      }),
    );
  }
}
