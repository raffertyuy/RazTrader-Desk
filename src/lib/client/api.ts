"use client";

export interface ApiMeta {
  readonly requestId: string;
  readonly generatedAt: string;
}

export interface ApiEnvelope<T> {
  readonly data: T;
  readonly meta: ApiMeta;
  /** Strong resource version supplied by the local API, when that endpoint is versioned. */
  readonly etag: string | null;
}

export class ClientApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly issues: readonly unknown[] = [],
  ) {
    super(message);
    this.name = "ClientApiError";
  }
}

async function decode<T>(response: Response): Promise<ApiEnvelope<T>> {
  const payload = (await response.json()) as
    | ApiEnvelope<T>
    | {
        readonly error?: {
          readonly code?: string;
          readonly message?: string;
          readonly status?: number;
          readonly issues?: readonly unknown[];
        };
      };
  if (!response.ok || "error" in payload) {
    const failure = "error" in payload ? payload.error : undefined;
    throw new ClientApiError(
      failure?.code ?? "REQUEST_FAILED",
      failure?.message ?? "The local request failed.",
      failure?.status ?? response.status,
      failure?.issues ?? [],
    );
  }
  if ("data" in payload && "meta" in payload) {
    return { ...payload, etag: response.headers.get("etag") };
  }
  throw new ClientApiError(
    "INVALID_RESPONSE",
    "The local server returned an invalid response.",
    502,
  );
}

export function requireEtag(response: Pick<ApiEnvelope<unknown>, "etag">): string {
  if (response.etag === null) {
    throw new ClientApiError(
      "INVALID_RESPONSE",
      "The local server did not return the required resource version.",
      502,
    );
  }
  return response.etag;
}

export async function getApi<T>(path: string, signal?: AbortSignal): Promise<ApiEnvelope<T>> {
  return decode<T>(
    await fetch(path, { method: "GET", cache: "no-store", credentials: "same-origin", signal }),
  );
}

export async function postFormApi<T>(
  path: `/api/v1/${string}`,
  body: FormData,
  signal?: AbortSignal,
): Promise<ApiEnvelope<T>> {
  if (!path.startsWith("/api/v1/") || path.includes("://")) {
    throw new ClientApiError(
      "INVALID_LOCAL_API_PATH",
      "The local request path is not allowed.",
      400,
    );
  }
  return decode<T>(
    await fetch(path, {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      body,
      signal,
    }),
  );
}

export async function mutateApi<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  headers?: Readonly<Record<string, string>>,
): Promise<ApiEnvelope<T> | null> {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  return decode<T>(response);
}
