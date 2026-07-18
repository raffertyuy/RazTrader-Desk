import type {
  IbkrConnectionStatus,
  IbkrGatewayPort,
} from "@/application/ports/ibkr-gateway";
import { AppError } from "@/lib/api/errors";
import type { MarketDataMode } from "@/lib/config/env";

export interface IbkrDiagnosticsDto extends IbkrConnectionStatus {
  readonly fallbackActive: boolean;
}

export class IbkrDiagnosticsService {
  public constructor(
    private readonly dependencies: {
      readonly client: IbkrGatewayPort;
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
