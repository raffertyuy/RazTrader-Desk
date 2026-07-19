import type { IbkrConnectionStatus, IbkrGatewayPort } from "@/application/ports/ibkr-gateway";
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
      readonly marketDataPrivacyBlocked?: boolean;
    },
  ) {}

  public async getStatus(signal?: AbortSignal): Promise<IbkrDiagnosticsDto> {
    const status = await this.dependencies.client.getConnectionStatus(signal);
    const privacyBlocked =
      this.dependencies.marketDataPrivacyBlocked === true && status.state === "AUTHENTICATED";
    return {
      ...status,
      state: privacyBlocked ? "UNKNOWN" : status.state,
      safeMessage: privacyBlocked
        ? "The gateway is authenticated, but IBKR market data is disabled pending privacy review."
        : status.safeMessage,
      fallbackActive:
        this.dependencies.marketDataMode === "hybrid" &&
        (privacyBlocked || status.state !== "AUTHENTICATED") &&
        status.state !== "DISABLED",
    };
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
