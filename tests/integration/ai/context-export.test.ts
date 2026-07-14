import { describe, expect, it, vi } from "vitest";

import type { AiContextReadPort } from "@/application/services/ai-context-service";
import { AiContextService } from "@/application/services/ai-context-service";
import type { Clock } from "@/application/ports/system";
import { main } from "../../../scripts/ai-context";

const INSTANT = "2026-07-14T00:00:00.000Z";

function createContextService() {
  const reader: AiContextReadPort = {
    readSnapshot: async () => ({
      watchlist: [],
      positions: [
        {
          assetId: "11111111-1111-4111-8111-111111111111",
          displaySymbol: "AAPL",
          quantity: "1",
          averageCost: "100",
          costBasis: "100",
          currency: "USD",
          realizedProfitLoss: "0",
          calculatedAt: INSTANT,
        },
      ],
      ledgerEvents: [],
      theses: [],
      personalTargets: [],
      cachedQuotes: [],
      cachedNews: [],
      completeness: { marketDataComplete: true, missingAssetIds: [], warnings: [] },
    }),
  };
  const clock: Clock = {
    now: () => new Date(INSTANT),
    nowMs: () => Date.parse(INSTANT),
  };
  return new AiContextService({ reader, clock });
}

describe("read-only AI context", () => {
  it("adds required content classifications and exposes no mutation surface", async () => {
    const service = createContextService();
    const document = await service.generate();

    expect(document).toMatchObject({
      schema: "raz-trader-watchlist-ai-context",
      schemaVersion: "1.0",
      generatedAt: INSTANT,
      readOnly: true,
      positions: [expect.objectContaining({ contentClass: "CALCULATED" })],
    });
    expect(JSON.stringify(document)).not.toMatch(/mutation|tradeOperation|filesystem|credential/i);
    expect(Object.keys(service)).not.toEqual(
      expect.arrayContaining(["create", "update", "delete"]),
    );
  });

  it("writes JSON only to stdout by default", async () => {
    const stdout = { write: vi.fn<(chunk: string) => boolean>(() => true) };
    const writeFile = vi.fn();
    await main(["--pretty"], { service: createContextService(), stdout, writeFile });

    expect(stdout.write).toHaveBeenCalledOnce();
    expect(stdout.write.mock.calls[0]?.[0]).toContain('\n  "readOnly": true');
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("writes only to an explicit output path and rejects mutation-like/unknown flags", async () => {
    const stdout = { write: vi.fn<(chunk: string) => boolean>(() => true) };
    const writeFile = vi.fn(async () => undefined);
    const mkdir = vi.fn(async () => undefined);
    await main(["--output", ".data/exports/context.json"], {
      service: createContextService(),
      stdout,
      writeFile,
      mkdir,
    });

    expect(stdout.write).not.toHaveBeenCalled();
    expect(writeFile).toHaveBeenCalledWith(
      ".data/exports/context.json",
      expect.stringContaining('"readOnly":true'),
      expect.objectContaining({ encoding: "utf8" }),
    );
    await expect(
      main(["--delete-ledger"], { service: createContextService(), stdout, writeFile }),
    ).rejects.toMatchObject({ code: "INVALID_CLI_ARGUMENT" });
  });
});
