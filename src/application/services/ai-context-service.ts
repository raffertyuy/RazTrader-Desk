import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import {
  aiCachedNewsSchema,
  aiCachedQuoteSchema,
  aiContextDocumentSchema,
  aiLedgerEventSchema,
  aiPersonalTargetSchema,
  aiPositionSchema,
  aiThesisSchema,
  aiWatchlistItemSchema,
  type AiContextDocument,
} from "@/domain/backup/ai-context-schema";
import { AppError } from "@/lib/api/errors";
import type { z } from "zod";

type WithoutContentClass<T> = Omit<T, "contentClass">;

export interface AiContextSnapshot {
  readonly watchlist: readonly z.input<typeof aiWatchlistItemSchema>[];
  readonly positions: readonly WithoutContentClass<z.input<typeof aiPositionSchema>>[];
  readonly ledgerEvents: readonly WithoutContentClass<z.input<typeof aiLedgerEventSchema>>[];
  readonly theses: readonly WithoutContentClass<z.input<typeof aiThesisSchema>>[];
  readonly personalTargets: readonly WithoutContentClass<z.input<typeof aiPersonalTargetSchema>>[];
  readonly cachedQuotes: readonly WithoutContentClass<z.input<typeof aiCachedQuoteSchema>>[];
  readonly cachedNews: readonly WithoutContentClass<z.input<typeof aiCachedNewsSchema>>[];
  readonly completeness: z.input<typeof aiContextDocumentSchema>["completeness"];
}

export interface AiContextReadPort {
  readSnapshot(): Promise<AiContextSnapshot>;
}

export interface AiContextServiceDependencies {
  readonly reader: AiContextReadPort;
  readonly clock?: Clock;
  readonly disclaimer?: string;
}

const DEFAULT_DISCLAIMER =
  "Informational local context only; market data may be delayed and this is not financial advice.";

export class AiContextService {
  private readonly clock: Clock;

  constructor(private readonly dependencies: AiContextServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
  }

  async generate(): Promise<AiContextDocument> {
    const snapshot = await this.dependencies.reader.readSnapshot();
    const result = aiContextDocumentSchema.safeParse({
      schema: "raz-trader-watchlist-ai-context",
      schemaVersion: "1.0",
      generatedAt: this.clock.now().toISOString(),
      readOnly: true,
      disclaimer: this.dependencies.disclaimer ?? DEFAULT_DISCLAIMER,
      watchlist: snapshot.watchlist,
      positions: snapshot.positions.map((position) => ({
        ...position,
        contentClass: "CALCULATED",
      })),
      ledgerEvents: snapshot.ledgerEvents.map((event) => ({
        ...event,
        contentClass: "USER_ENTERED",
      })),
      theses: snapshot.theses.map((thesis) => ({
        ...thesis,
        contentClass: "USER_ENTERED",
      })),
      personalTargets: snapshot.personalTargets.map((target) => ({
        ...target,
        contentClass: "USER_ENTERED",
      })),
      cachedQuotes: snapshot.cachedQuotes.map((quote) => ({
        ...quote,
        contentClass: "PROVIDER_SOURCED",
      })),
      cachedNews: snapshot.cachedNews.map((news) => ({
        ...news,
        contentClass: "PROVIDER_SOURCED",
      })),
      completeness: snapshot.completeness,
    });
    if (!result.success) {
      throw new AppError({
        code: "AI_CONTEXT_INVALID",
        status: 500,
        message: "Read-only local context could not be represented safely.",
        cause: result.error,
      });
    }
    return result.data;
  }
}

let defaultAiContextService: AiContextService | null = null;

export function setDefaultAiContextService(service: AiContextService): void {
  defaultAiContextService = service;
}

export function getDefaultAiContextService(): AiContextService {
  if (defaultAiContextService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Read-only AI context is not configured yet.",
      retryable: true,
    });
  }
  return defaultAiContextService;
}
