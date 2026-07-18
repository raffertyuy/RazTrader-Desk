import type { MarketDataMode } from "@/lib/config/env";
import { AppError } from "@/lib/api/errors";
import type {
  IbkrConnectionStatus,
  IbkrGatewayClient,
} from "@/infrastructure/market-data/ibkr/ibkr-gateway-client";

export interface IbkrDiagnosticsDto extends IbkrConnectionStatus {
  readonly fallbackActive: boolean;
}

export class IbkrDiagnosticsService {
  public constructor(
    private readonly dependencies: {
      readonly client: Pick<IbkrGatewayClient, "getConnectionStatus" | "keepSessionAlive">;
      readonly marketDataMode: MarketDataMode;
    },
  ) {}

  public async getStatus(signal?: AbortSignal): Promise<IbkrDiagnosticsDto> {
    const status = await this.dependencies.client.getConnectionStatus(signal);
    return {
      ...status,
      fallbackActive:
        this.dependencies.marketDataMode === "hybrid" && status.state !== "AUTHENTICATED",
    };
  }

  public async keepAlive(signal?: AbortSignal): Promise<boolean> {
    return this.dependencies.client.keepSessionAlive(signal);
  }
}

let defaultIbkrDiagnosticsService: IbkrDiagnosticsService | null = null;

export function setDefaultIbkrDiagnosticsService(service: IbkrDiagnosticsService): void {
  defaultIbkrDiagnosticsService = service;
}

export function getDefaultIbkrDiagnosticsService(): IbkrDiagnosticsService {
  if (defaultIbkrDiagnosticsService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "IBKR diagnostics are unavailable.",
    });
  }
  return defaultIbkrDiagnosticsService;
}
