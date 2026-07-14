import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { errorFromUnknown } from "../../../src/lib/api/errors";
import { errorResponse, successResponse } from "../../../src/lib/api/responses";
import {
  assertJsonContentType,
  assertSameOrigin,
  parseBoundedJson,
  parseSearchParams,
} from "../../../src/lib/security/requests";

const origin = "http://127.0.0.1:3000";

function mutationRequest(options: {
  readonly requestUrl?: string;
  readonly host?: string | null;
  readonly browserOrigin?: string | null;
  readonly fetchSite?: string | null;
  readonly extraHeaders?: HeadersInit;
}): Request {
  const headers = new Headers(options.extraHeaders);
  if (options.host !== null) headers.set("host", options.host ?? "127.0.0.1:3000");
  if (options.browserOrigin !== null) headers.set("origin", options.browserOrigin ?? origin);
  if (options.fetchSite !== null) {
    headers.set("sec-fetch-site", options.fetchSite ?? "same-origin");
  }
  return new Request(options.requestUrl ?? `${origin}/api/v1/watchlist`, {
    method: "POST",
    headers,
  });
}

function expectOriginRejected(request: Request): void {
  expect(() => assertSameOrigin(request)).toThrowError(
    expect.objectContaining({ code: "ORIGIN_NOT_ALLOWED", status: 403 }),
  );
}

describe("transport security boundaries", () => {
  it("accepts a same-origin mutation and rejects absent cross-site intent", () => {
    expect(() => assertSameOrigin(mutationRequest({}))).not.toThrow();
    expectOriginRejected(mutationRequest({ browserOrigin: null }));
    expectOriginRejected(
      mutationRequest({ browserOrigin: "https://attacker.test", fetchSite: "cross-site" }),
    );
  });

  it("accepts representative normalized, custom-port, and IP-literal targets", () => {
    const targets = [
      {
        requestUrl: "http://127.0.0.1:3000/api/v1/watchlist",
        expectedRequestUrl: "http://localhost:3000/api/v1/watchlist",
        host: "127.0.0.1:3000",
        browserOrigin: "http://127.0.0.1:3000",
      },
      {
        requestUrl: "http://localhost:3200/api/v1/watchlist",
        expectedRequestUrl: "http://localhost:3200/api/v1/watchlist",
        host: "localhost:3200",
        browserOrigin: "http://localhost:3200",
      },
      {
        requestUrl: "http://[fd00::1234]:3000/api/v1/watchlist",
        expectedRequestUrl: "http://[fd00::1234]:3000/api/v1/watchlist",
        host: "[fd00::1234]:3000",
        browserOrigin: "http://[fd00::1234]:3000",
      },
    ];

    for (const target of targets) {
      const request = new NextRequest(target.requestUrl, {
        method: "POST",
        headers: {
          host: target.host,
          origin: target.browserOrigin,
          "sec-fetch-site": "same-origin",
        },
      });
      expect(request.url).toBe(target.expectedRequestUrl);
      expect(request.headers.get("host")).toBe(target.host);
      expect(() => assertSameOrigin(request)).not.toThrow();
    }
  });

  it("rejects missing or malformed Host authorities", () => {
    for (const host of [
      null,
      "user@localhost:3000",
      "localhost:3000/path",
      "localhost:not-a-port",
    ]) {
      expectOriginRejected(mutationRequest({ host }));
    }
  });

  it("rejects malformed, opaque, and cross-scheme/host/port origins", () => {
    for (const browserOrigin of [
      null,
      "not-an-origin",
      "null",
      "https://127.0.0.1:3000",
      "http://localhost:3000",
      "http://127.0.0.1:3200",
    ]) {
      expectOriginRejected(mutationRequest({ browserOrigin }));
    }
  });

  it("rejects arbitrary DNS targets and non-same-origin fetch metadata", () => {
    expectOriginRejected(
      mutationRequest({
        requestUrl: "http://portfolio.example.test:3000/api/v1/watchlist",
        host: "portfolio.example.test:3000",
        browserOrigin: "http://portfolio.example.test:3000",
      }),
    );
    expectOriginRejected(mutationRequest({ fetchSite: "cross-site" }));
  });

  it("ignores forwarded metadata without allowing it to select the scheme", () => {
    const forwardedHeaders = {
      host: "127.0.0.1:3000",
      "sec-fetch-site": "same-origin",
      forwarded: 'for="203.0.113.7";host="attacker.test";proto=https',
      "x-forwarded-host": "attacker.test",
      "x-forwarded-proto": "https",
    };
    const request = new NextRequest("https://127.0.0.1:3000/api/v1/watchlist", {
      method: "POST",
      headers: { ...forwardedHeaders, origin },
    });
    const forgedScheme = new NextRequest("https://127.0.0.1:3000/api/v1/watchlist", {
      method: "POST",
      headers: { ...forwardedHeaders, origin: "https://127.0.0.1:3000" },
    });

    expect(request.url).toBe("https://localhost:3000/api/v1/watchlist");
    expect(() => assertSameOrigin(request)).not.toThrow();
    expectOriginRejected(forgedScheme);
  });

  it("requires the declared JSON media type", () => {
    const request = new Request(`${origin}/api`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    });
    expect(() => assertJsonContentType(request)).toThrowError(
      expect.objectContaining({ code: "INVALID_REQUEST", status: 415 }),
    );
  });

  it("rejects a body over the declared byte limit before parsing", async () => {
    const request = new Request(`${origin}/api`, {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": "21" },
      body: JSON.stringify({ value: "123456789" }),
    });
    await expect(
      parseBoundedJson(request, z.object({ value: z.string() }), 20),
    ).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE", status: 413 });
  });

  it("maps query validation without echoing hostile values", () => {
    const params = new URLSearchParams({ limit: "not-a-number", secret: "never-echo" });
    try {
      parseSearchParams(params, z.object({ limit: z.coerce.number().int() }));
      throw new Error("Expected query validation to fail");
    } catch (error) {
      expect(error).toEqual(expect.objectContaining({ code: "INVALID_REQUEST", status: 400 }));
      expect(JSON.stringify(error)).not.toContain("never-echo");
    }
  });

  it("creates no-store success envelopes with stable content ETags", async () => {
    const first = successResponse(
      { hello: "world" },
      { requestId: "00000000-0000-4000-8000-000000000001" },
    );
    const second = successResponse(
      { hello: "world" },
      { requestId: "00000000-0000-4000-8000-000000000002" },
    );

    expect(first.headers.get("cache-control")).toBe("no-store");
    expect(first.headers.get("etag")).toBe(second.headers.get("etag"));
    expect(await first.json()).toMatchObject({ data: { hello: "world" } });
  });

  it("redacts unexpected errors and absolute paths from public responses", async () => {
    const safe = errorFromUnknown(
      new Error("database failed at C:\\Users\\person\\portfolio.sqlite"),
    );
    expect(safe).toMatchObject({ code: "INTERNAL_ERROR", status: 500 });
    expect(safe.message).not.toMatch(/Users|portfolio\.sqlite/);

    const response = errorResponse(safe, {
      requestId: "00000000-0000-4000-8000-000000000003",
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      error: { code: "INTERNAL_ERROR", status: 500, retryable: false, issues: [] },
    });
  });
});
