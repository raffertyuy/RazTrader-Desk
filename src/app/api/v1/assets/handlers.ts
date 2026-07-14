import type {
  ChartRange,
  MarketWorkspaceService,
  RefreshSection,
} from "@/application/services/market-workspace-service";
import { chartRanges } from "@/application/services/market-workspace-service";
import type { ChartInterval } from "@/domain/market-data/types";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson, parseSearchParams } from "@/lib/security/requests";
import { z } from "zod";

const chartIntervals = [
  "1m",
  "2m",
  "5m",
  "15m",
  "30m",
  "60m",
  "90m",
  "1h",
  "1d",
  "5d",
  "1wk",
  "1mo",
  "3mo",
] as const satisfies readonly ChartInterval[];

const refreshSections = [
  "QUOTE",
  "CHART",
  "FUNDAMENTALS",
  "DIVIDENDS",
  "ANALYST_TARGETS",
  "EARNINGS",
  "NEWS",
] as const satisfies readonly RefreshSection[];

const searchSchema = z
  .object({
    q: z.string().trim().min(1).max(100),
    marketHint: z.enum(["US", "SG", "FOREX"]).optional(),
    limit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .strict();

const resolveSchema = z
  .object({
    query: z.string().trim().min(1).max(100),
    provider: z.enum(["YAHOO", "FIXTURE"]),
    providerSymbol: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9.^=\-]+$/u),
    displaySymbol: z.string().trim().min(1).max(32),
    marketHint: z.enum(["US", "SG", "FOREX"]).optional(),
  })
  .strict();

const chartSchema = z
  .object({
    range: z.enum(chartRanges),
    interval: z.enum(chartIntervals).default("1d"),
    includePrePost: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  })
  .strict();

const newsSchema = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }).strict();

const refreshSchema = z
  .object({
    sections: z
      .array(z.enum(refreshSections))
      .min(1)
      .max(7)
      .refine((value) => new Set(value).size === value.length, "Refresh sections must be unique.")
      .optional(),
  })
  .strict();

export interface AssetHandlerDependencies {
  readonly service: Pick<
    MarketWorkspaceService,
    | "searchAssets"
    | "resolveAsset"
    | "enrichAsset"
    | "getAssetDetail"
    | "getChart"
    | "getNews"
    | "refreshAssetSections"
  >;
}

export function createAssetSearchHandler(
  dependencies: AssetHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const input = parseSearchParams(new URL(request.url).searchParams, searchSchema);
      return successResponse(
        await dependencies.service.searchAssets({
          query: input.q,
          marketHint: input.marketHint,
          limit: input.limit,
        }),
        { etag: false },
      );
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createAssetResolveHandler(
  dependencies: AssetHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      assertSameOrigin(request);
      const input = await parseBoundedJson(request, resolveSchema);
      const result = await dependencies.service.resolveAsset(input);
      return successResponse(result.asset, { etag: false, status: result.created ? 201 : 200 });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createAssetDetailHandler(
  dependencies: AssetHandlerDependencies,
): (assetId: string) => Promise<Response> {
  return async (assetId) => {
    try {
      return successResponse(await dependencies.service.getAssetDetail(assetId), { etag: false });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createAssetChartHandler(
  dependencies: AssetHandlerDependencies,
): (request: Request, assetId: string) => Promise<Response> {
  return async (request, assetId) => {
    try {
      const input = parseSearchParams(new URL(request.url).searchParams, chartSchema);
      return successResponse(
        await dependencies.service.getChart({
          assetId,
          range: input.range as ChartRange,
          interval: input.interval,
          includePrePost: input.includePrePost,
        }),
        { etag: false },
      );
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createAssetNewsHandler(
  dependencies: AssetHandlerDependencies,
): (request: Request, assetId: string) => Promise<Response> {
  return async (request, assetId) => {
    try {
      const input = parseSearchParams(new URL(request.url).searchParams, newsSchema);
      return successResponse(await dependencies.service.getNews(assetId, input.limit), {
        etag: false,
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createAssetRefreshHandler(
  dependencies: AssetHandlerDependencies,
): (request: Request, assetId: string) => Promise<Response> {
  return async (request, assetId) => {
    try {
      assertSameOrigin(request);
      const input =
        request.body === null
          ? { sections: undefined }
          : await parseBoundedJson(request, refreshSchema);
      const sections = input.sections ?? refreshSections;
      await dependencies.service.enrichAsset(assetId);
      const outcomes = await dependencies.service.refreshAssetSections(assetId, sections);
      return successResponse({ outcomes }, { etag: false });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
