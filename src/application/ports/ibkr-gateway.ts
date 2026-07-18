export const ibkrConnectionStates = [
  "DISABLED",
  "GATEWAY_UNREACHABLE",
  "LOGIN_REQUIRED",
  "AUTHENTICATED",
  "COMPETING_SESSION",
  "RATE_LIMITED",
  "MAINTENANCE",
  "UNKNOWN",
] as const;

export type IbkrConnectionState = (typeof ibkrConnectionStates)[number];

export interface IbkrConnectionStatus {
  readonly state: IbkrConnectionState;
  readonly checkedAt: string;
  readonly authenticated: boolean;
  readonly gatewayOrigin: string;
  readonly loginUrl: string | null;
  readonly retryAfterSeconds: number | null;
  readonly safeMessage: string;
}

export interface IbkrGatewayPort {
  getConnectionStatus(signal?: AbortSignal): Promise<IbkrConnectionStatus>;
  keepSessionAlive(signal?: AbortSignal): Promise<boolean>;
}
