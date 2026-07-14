export interface IdempotentMutationRequest {
  readonly scope: string;
  readonly key: string;
  readonly canonicalRequest: string;
  readonly nowMs: number;
  readonly ttlMs?: number;
}

export interface IdempotentMutationResult<T> {
  readonly statusCode: number;
  readonly response: T;
  readonly replayed: boolean;
}

export interface IdempotencyPort {
  execute<T>(
    request: IdempotentMutationRequest,
    operation: () => { readonly statusCode: number; readonly response: T },
  ): IdempotentMutationResult<T>;
  pruneExpired(nowMs: number): number;
}
