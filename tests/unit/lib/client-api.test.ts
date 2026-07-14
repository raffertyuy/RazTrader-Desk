import { afterEach, describe, expect, it, vi } from "vitest";

import { getApi, mutateApi, requireEtag } from "@/lib/client/api";

const META = {
  requestId: "00000000-0000-4000-8000-000000000001",
  generatedAt: "2026-07-14T00:00:00.000Z",
};

describe("client API transport", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the GET transport policy and preserves a strong response ETag", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(async () =>
      Response.json(
        { data: { value: "local" }, meta: META },
        { headers: { etag: '"resource-v1"' } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      getApi<{ readonly value: string }>("/api/v1/value", controller.signal),
    ).resolves.toMatchObject({
      data: { value: "local" },
      etag: '"resource-v1"',
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/value", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    });
  });

  it("surfaces structured errors and safely defaults incomplete failure payloads", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          error: {
            code: "VALIDATION_ERROR",
            message: "The request was invalid.",
            status: 422,
            issues: [{ path: ["symbol"] }],
          },
        }),
      ),
    );
    await expect(getApi("/api/v1/value")).rejects.toMatchObject({
      name: "ClientApiError",
      code: "VALIDATION_ERROR",
      status: 422,
      issues: [{ path: ["symbol"] }],
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({}, { status: 503 })),
    );
    await expect(getApi("/api/v1/value")).rejects.toMatchObject({
      code: "REQUEST_FAILED",
      message: "The local request failed.",
      status: 503,
      issues: [],
    });
  });

  it("rejects a successful response that is not an API envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ unexpected: true })),
    );

    await expect(getApi("/api/v1/value")).rejects.toMatchObject({
      name: "ClientApiError",
      code: "INVALID_RESPONSE",
      status: 502,
    });
  });

  it("requires an ETag only for versioned resource mutations", () => {
    expect(requireEtag({ etag: '"resource-v2"' })).toBe('"resource-v2"');
    expect(() => requireEtag({ etag: null })).toThrowError(
      expect.objectContaining({ name: "ClientApiError", code: "INVALID_RESPONSE", status: 502 }),
    );
  });

  it("serializes mutation bodies and permits an explicit content type", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: { saved: true }, meta: META }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      mutateApi<{ readonly saved: boolean }>(
        "/api/v1/value",
        "PATCH",
        { value: 2 },
        { "content-type": "application/merge-patch+json", "if-match": '"resource-v1"' },
      ),
    ).resolves.toMatchObject({ data: { saved: true }, etag: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/value", {
      method: "PATCH",
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        "content-type": "application/merge-patch+json",
        "if-match": '"resource-v1"',
      },
      body: JSON.stringify({ value: 2 }),
    });
  });

  it("returns null for a bodyless 204 mutation without JSON decoding", async () => {
    const response = new Response(null, { status: 204 });
    const jsonSpy = vi.spyOn(response, "json");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => response),
    );

    await expect(mutateApi("/api/v1/value", "DELETE")).resolves.toBeNull();
    expect(jsonSpy).not.toHaveBeenCalled();
  });
});
